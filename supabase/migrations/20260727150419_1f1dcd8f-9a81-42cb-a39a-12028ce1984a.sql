CREATE OR REPLACE FUNCTION public.fsaos_ingest_sweep()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  m record; v_status int; v_max int; v_grace int;
  v_url text; v_secret text; v_new_req bigint; v_attempts int;
  v_payload jsonb; v_wrapped jsonb;
  v_batch_size constant int := 300;
  v_max_batches constant int := 3;
  v_vt constant int := 60;
  v_batch_idx int := 0;
  v_batch_rows int;
BEGIN
  -- v8.1: HTTP timeout raised 15s -> 60s to match FSAOS post-routing-fix p99.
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

  WHILE v_batch_idx < v_max_batches LOOP
    v_batch_idx := v_batch_idx + 1;
    v_batch_rows := 0;

    FOR m IN SELECT * FROM pgmq.read('fsaos_ingest', v_vt, v_batch_size) LOOP
      v_batch_rows := v_batch_rows + 1;

      IF m.message ? 'payload' THEN
        v_wrapped := m.message;
        v_payload := m.message->'payload';
      ELSE
        v_wrapped := jsonb_build_object(
          'payload', m.message,
          'request_id', NULL,
          'attempts', 0,
          'sent_at', now()
        );
        v_payload := m.message;
      END IF;

      IF v_payload IS NULL OR jsonb_typeof(v_payload) <> 'object'
         OR NOT (v_payload ? 'source_table') THEN
        INSERT INTO public.fsaos_ingest_dlq (attempts, last_status, payload)
        VALUES (COALESCE((v_wrapped->>'attempts')::int, 0), NULL,
                jsonb_build_object('reason','malformed_no_source_table','raw',m.message));
        PERFORM pgmq.archive('fsaos_ingest', m.msg_id);
        INSERT INTO public.fsaos_ingest_config (key, value)
        VALUES ('dropped_malformed_count', '1')
        ON CONFLICT (key) DO UPDATE SET value = ((public.fsaos_ingest_config.value)::int + 1)::text;
        CONTINUE;
      END IF;

      v_status := NULL;
      IF (v_wrapped->>'request_id') IS NOT NULL THEN
        SELECT status_code INTO v_status FROM net._http_response
         WHERE id = (v_wrapped->>'request_id')::bigint;
      END IF;

      IF v_status BETWEEN 200 AND 299 THEN
        PERFORM pgmq.archive('fsaos_ingest', m.msg_id);

      ELSIF v_status IN (429, 503) THEN
        PERFORM pgmq.send('fsaos_ingest', jsonb_build_object(
          'payload', v_payload, 'request_id', NULL,
          'attempts', GREATEST(COALESCE((v_wrapped->>'attempts')::int, 1) - 1, 0),
          'sent_at', now()));
        PERFORM pgmq.archive('fsaos_ingest', m.msg_id);

      ELSIF v_status IS NULL
            AND (v_wrapped->>'sent_at') IS NOT NULL
            AND (v_wrapped->>'sent_at')::timestamptz > now() - make_interval(secs => v_grace) THEN
        NULL;

      ELSE
        v_attempts := COALESCE((v_wrapped->>'attempts')::int, 0);
        IF v_attempts >= v_max THEN
          INSERT INTO public.fsaos_ingest_dlq (attempts, last_status, payload)
          VALUES (v_attempts, v_status, v_payload);
          PERFORM pgmq.archive('fsaos_ingest', m.msg_id);
        ELSE
          v_new_req := net.http_post(
            url := v_url, body := v_payload,
            headers := jsonb_build_object('Content-Type','application/json',
                                          'Authorization','Bearer ' || v_secret),
            timeout_milliseconds := 60000);
          PERFORM pgmq.send('fsaos_ingest', jsonb_build_object(
            'payload', v_payload, 'request_id', v_new_req,
            'attempts', v_attempts + 1, 'sent_at', now()));
          PERFORM pgmq.archive('fsaos_ingest', m.msg_id);
        END IF;
      END IF;
    END LOOP;

    EXIT WHEN v_batch_rows = 0;
  END LOOP;
END;
$function$;

-- Purge helper: archive everything currently pending in the queue.
CREATE OR REPLACE FUNCTION public.fsaos_purge_pending()
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $$
DECLARE
  v_count bigint := 0;
  m record;
BEGIN
  FOR m IN SELECT * FROM pgmq.read('fsaos_ingest', 30, 1000) LOOP
    PERFORM pgmq.archive('fsaos_ingest', m.msg_id);
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.fsaos_purge_pending() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fsaos_purge_pending() TO service_role;