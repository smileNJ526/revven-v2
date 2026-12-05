CREATE OR REPLACE FUNCTION public.fsaos_lifecycle_watchdog()
RETURNS TABLE(replayed bigint, sweep_calls integer, queue_depth bigint, dlq_lifecycle_remaining bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $$
DECLARE
  v_since timestamptz := '2026-07-28 04:00:00+00'::timestamptz;
  v_replayed bigint := 0;
  v_depth bigint := 0;
  v_remaining bigint := 0;
  v_i int;
BEGIN
  IF NOT pg_try_advisory_xact_lock(hashtext('fsaos_lifecycle_watchdog')) THEN
    RETURN QUERY SELECT 0::bigint, 0::integer, NULL::bigint, NULL::bigint;
    RETURN;
  END IF;

  WITH pick AS (
    SELECT DISTINCT ON (payload->>'source_table', COALESCE(payload->>'user_id', payload->'record'->>'id'))
      id,
      payload
    FROM public.fsaos_ingest_dlq
    WHERE failed_at >= v_since
      AND payload->>'verb' = 'insert'
      AND payload->>'source_table' IN ('users','profiles')
    ORDER BY payload->>'source_table', COALESCE(payload->>'user_id', payload->'record'->>'id'), id DESC
  ), sent AS (
    SELECT
      id,
      pgmq.send('fsaos_ingest', jsonb_build_object(
        'payload', payload,
        'request_id', NULL,
        'attempts', 0,
        'sent_at', now()
      )) AS msg_id
    FROM pick
  ), del AS (
    DELETE FROM public.fsaos_ingest_dlq d
    USING pick
    WHERE d.id = pick.id
    RETURNING d.id
  )
  SELECT count(*) INTO v_replayed FROM del;

  FOR v_i IN 1..3 LOOP
    PERFORM public.fsaos_ingest_sweep();
  END LOOP;

  SELECT count(*) INTO v_depth FROM pgmq.q_fsaos_ingest;

  SELECT count(*) INTO v_remaining
  FROM public.fsaos_ingest_dlq
  WHERE failed_at >= v_since
    AND payload->>'verb' = 'insert'
    AND payload->>'source_table' IN ('users','profiles');

  RETURN QUERY SELECT v_replayed, 3, v_depth, v_remaining;
END;
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'fsaos-lifecycle-watchdog') THEN
    PERFORM cron.unschedule('fsaos-lifecycle-watchdog');
  END IF;
END $$;

SELECT cron.schedule(
  'fsaos-lifecycle-watchdog',
  '*/3 * * * *',
  $$SELECT * FROM public.fsaos_lifecycle_watchdog();$$
);