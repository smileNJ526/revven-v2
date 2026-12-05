CREATE OR REPLACE FUNCTION public.fsaos_ingest_sweep() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
DECLARE
  m record; v_status int; v_max int; v_grace int;
  v_url text; v_secret text; v_new_req bigint; v_attempts int; v_payload jsonb;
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

  -- v5: batch 500 -> 100 (flood control at the source; ~10 req/s ceiling)
  FOR m IN SELECT * FROM pgmq.read('fsaos_ingest', 30, 100) LOOP
    v_payload := m.message->'payload';

    -- v6 GUARD: never send an empty/malformed body (the null-payload loop).
    IF v_payload IS NULL OR jsonb_typeof(v_payload) <> 'object'
       OR NOT (v_payload ? 'source_table') THEN
      PERFORM pgmq.archive('fsaos_ingest', m.msg_id);
      INSERT INTO public.fsaos_ingest_config (key, value)
      VALUES ('dropped_malformed_count', '1')
      ON CONFLICT (key) DO UPDATE SET value = ((public.fsaos_ingest_config.value)::int + 1)::text;
      CONTINUE;
    END IF;

    v_status := NULL;
    IF (m.message->>'request_id') IS NOT NULL THEN
      SELECT status_code INTO v_status FROM net._http_response
       WHERE id = (m.message->>'request_id')::bigint;
    END IF;

    IF v_status BETWEEN 200 AND 299 THEN
      PERFORM pgmq.archive('fsaos_ingest', m.msg_id);

    ELSIF v_status IN (429, 503) THEN
      PERFORM pgmq.send('fsaos_ingest', jsonb_build_object(
        'payload', v_payload, 'request_id', NULL,
        'attempts', GREATEST(COALESCE((m.message->>'attempts')::int, 1) - 1, 0),
        'sent_at', now()));
      PERFORM pgmq.archive('fsaos_ingest', m.msg_id);

    ELSIF v_status IS NULL
          AND (m.message->>'sent_at')::timestamptz > now() - make_interval(secs => v_grace) THEN
      NULL;

    ELSE
      v_attempts := COALESCE((m.message->>'attempts')::int, 0);
      IF v_attempts >= v_max THEN
        INSERT INTO public.fsaos_ingest_dlq (attempts, last_status, payload)
        VALUES (v_attempts, v_status, v_payload);
        PERFORM pgmq.archive('fsaos_ingest', m.msg_id);
      ELSE
        v_new_req := net.http_post(
          url := v_url, body := v_payload,
          headers := jsonb_build_object('Content-Type','application/json',
                                        'Authorization','Bearer ' || v_secret),
          timeout_milliseconds := 15000);
        PERFORM pgmq.send('fsaos_ingest', jsonb_build_object(
          'payload', v_payload, 'request_id', v_new_req,
          'attempts', v_attempts + 1, 'sent_at', now()));
        PERFORM pgmq.archive('fsaos_ingest', m.msg_id);
      END IF;
    END IF;
  END LOOP;
END $fn$;

DROP FUNCTION IF EXISTS public.fsaos_replay_dlq_batch(integer);

CREATE OR REPLACE FUNCTION public.fsaos_replay_dlq_batch(p_batch int DEFAULT 200)
RETURNS TABLE(replayed bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
BEGIN
  RETURN QUERY
  WITH pick AS (
    SELECT id, payload FROM public.fsaos_ingest_dlq
    WHERE payload IS NOT NULL AND jsonb_typeof(payload) = 'object'
      AND payload ? 'source_table'
    ORDER BY
      CASE
        WHEN payload->>'source_table' IN ('users','profiles') THEN 0
        WHEN payload->>'user_id' IS NOT NULL THEN 1
        ELSE 2
      END,
      failed_at
    LIMIT p_batch
    FOR UPDATE SKIP LOCKED
  ), enq AS (
    SELECT p.id, pgmq.send('fsaos_ingest', jsonb_build_object(
      'payload', p.payload, 'request_id', NULL,
      'attempts', 0, 'sent_at', now())) FROM pick p
  )
  DELETE FROM public.fsaos_ingest_dlq d USING pick p WHERE d.id = p.id
  RETURNING 1::bigint;
END $fn$;