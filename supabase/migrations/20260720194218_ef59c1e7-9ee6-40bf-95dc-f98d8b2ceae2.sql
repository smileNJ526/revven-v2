-- 1) Update gateway URL to canonical /w/ path
UPDATE public.fsaos_ingest_config
SET value = 'https://fsaos-mcp-gw-rust.fly.dev/webhooks/w/d84701f3-7577-4bd2-a773-0b311890cb73'
WHERE key = 'gateway_url';

-- 2) Swap header from x-fsaos-app-secret to Authorization: Bearer <secret>
CREATE OR REPLACE FUNCTION public.fsaos_drift_probe()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE v_url text; v_secret text; v_unattached text[];
BEGIN
  SELECT value INTO v_url FROM public.fsaos_ingest_config WHERE key='gateway_url';
  SELECT decrypted_secret INTO v_secret FROM vault.decrypted_secrets WHERE name='fsaos_app_secret';
  IF v_url LIKE '%REPLACE_%' OR v_secret IS NULL THEN RETURN; END IF;
  SELECT array_agg(t.table_name) INTO v_unattached
  FROM information_schema.tables t
  WHERE t.table_schema='public' AND t.table_type='BASE TABLE'
    AND t.table_name NOT IN ('fsaos_ingest_config','fsaos_ingest_dlq')
    AND t.table_name NOT LIKE 'pgmq%'
    AND NOT EXISTS (SELECT 1 FROM pg_trigger tr JOIN pg_class c ON c.oid=tr.tgrelid
                    WHERE c.relname=t.table_name AND tr.tgname='fsaos_row_signal_trg');
  IF v_unattached IS NOT NULL THEN
    PERFORM net.http_post(url := v_url,
      body := jsonb_build_object('source','revven-classic','signal','drift_probe',
                                 'unattached_tables', v_unattached, 'emitted_at', now()),
      headers := jsonb_build_object('Content-Type','application/json',
                                    'Authorization', 'Bearer ' || v_secret));
  END IF;
END $function$;

CREATE OR REPLACE FUNCTION public.fsaos_ingest_sweep()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  m record; v_status int; v_max int; v_grace int;
  v_url text; v_secret text; v_new_req bigint; v_attempts int;
BEGIN
  IF NOT pg_try_advisory_xact_lock(hashtext('fsaos_ingest_sweep')) THEN
    RETURN;
  END IF;

  SELECT value::int INTO v_max   FROM public.fsaos_ingest_config WHERE key='max_attempts';
  SELECT value::int INTO v_grace FROM public.fsaos_ingest_config WHERE key='confirm_grace_seconds';
  SELECT value INTO v_url FROM public.fsaos_ingest_config WHERE key='gateway_url';
  SELECT decrypted_secret INTO v_secret FROM vault.decrypted_secrets WHERE name='fsaos_app_secret';

  IF v_url LIKE '%REPLACE_%' OR v_secret IS NULL THEN
    RETURN;
  END IF;

  FOR m IN SELECT * FROM pgmq.read('fsaos_ingest', 30, 500) LOOP
    v_status := NULL;
    IF (m.message->>'request_id') IS NOT NULL THEN
      SELECT status_code INTO v_status FROM net._http_response
       WHERE id = (m.message->>'request_id')::bigint;
    END IF;

    IF v_status BETWEEN 200 AND 299 THEN
      PERFORM pgmq.archive('fsaos_ingest', m.msg_id);

    ELSIF v_status IS NULL
          AND (m.message->>'sent_at')::timestamptz > now() - make_interval(secs => v_grace) THEN
      NULL;

    ELSE
      v_attempts := COALESCE((m.message->>'attempts')::int, 0);
      IF v_attempts >= v_max THEN
        INSERT INTO public.fsaos_ingest_dlq (attempts, last_status, payload)
        VALUES (v_attempts, v_status, m.message->'payload');
        PERFORM pgmq.archive('fsaos_ingest', m.msg_id);
      ELSE
        v_new_req := net.http_post(
          url := v_url, body := m.message->'payload',
          headers := jsonb_build_object('Content-Type','application/json',
                                        'Authorization', 'Bearer ' || v_secret));
        PERFORM pgmq.send('fsaos_ingest', jsonb_build_object(
          'payload', m.message->'payload', 'request_id', v_new_req,
          'attempts', v_attempts + 1, 'sent_at', now()));
        PERFORM pgmq.archive('fsaos_ingest', m.msg_id);
      END IF;
    END IF;
  END LOOP;
END $function$;

CREATE OR REPLACE FUNCTION public.fsaos_row_signal()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_rec jsonb; v_old jsonb; v_user_id text;
  v_payload jsonb; v_req_id bigint;
  v_url text; v_secret text;
BEGIN
  v_rec := to_jsonb(COALESCE(NEW, OLD)) - 'embedding' - 'embedding_model';
  v_old := CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(OLD) - 'embedding' - 'embedding_model' ELSE NULL END;

  v_user_id := CASE
    WHEN TG_TABLE_SCHEMA = 'auth' AND TG_TABLE_NAME = 'users' THEN v_rec->>'id'
    WHEN v_rec ? 'user_id' THEN v_rec->>'user_id'
    ELSE NULL
  END;

  v_payload := jsonb_build_object(
    'source',       'revven-classic',
    'source_table', TG_TABLE_NAME,
    'verb',         lower(TG_OP),
    'user_id',      v_user_id,
    'record',       CASE WHEN TG_OP = 'DELETE' THEN NULL ELSE v_rec END,
    'old_record',   CASE WHEN TG_OP = 'DELETE' THEN jsonb_build_object('id', v_rec->>'id')
                         ELSE v_old END,
    'emitted_at',   clock_timestamp()
  );

  SELECT value INTO v_url FROM public.fsaos_ingest_config WHERE key='gateway_url';
  SELECT decrypted_secret INTO v_secret FROM vault.decrypted_secrets WHERE name='fsaos_app_secret';

  IF v_url LIKE '%REPLACE_%' OR v_secret IS NULL THEN
    PERFORM pgmq.send('fsaos_ingest', jsonb_build_object(
      'payload', v_payload, 'request_id', NULL, 'attempts', 0, 'sent_at', now()));
    RETURN COALESCE(NEW, OLD);
  END IF;

  v_req_id := net.http_post(
    url     := v_url,
    body    := v_payload,
    headers := jsonb_build_object('Content-Type','application/json',
                                  'Authorization', 'Bearer ' || v_secret)
  );

  PERFORM pgmq.send('fsaos_ingest', jsonb_build_object(
    'payload', v_payload, 'request_id', v_req_id,
    'attempts', 1, 'sent_at', now()
  ));

  RETURN COALESCE(NEW, OLD);
EXCEPTION WHEN OTHERS THEN
  BEGIN
    PERFORM pgmq.send('fsaos_ingest', jsonb_build_object(
      'payload', v_payload, 'request_id', NULL, 'attempts', 0, 'sent_at', now()));
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'fsaos_row_signal: event on % DROPPED (send and enqueue both failed: %)', TG_TABLE_NAME, SQLERRM;
  END;
  RETURN COALESCE(NEW, OLD);
END $function$;

-- 3) Requeue DLQ back into pgmq (fresh attempts=0, request_id=NULL)
WITH moved AS (
  DELETE FROM public.fsaos_ingest_dlq
  RETURNING payload
)
SELECT pgmq.send('fsaos_ingest', jsonb_build_object(
  'payload', payload, 'request_id', NULL, 'attempts', 0, 'sent_at', now()
))
FROM moved;
