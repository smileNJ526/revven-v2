-- Unschedule any prior FSAOS sweep cron entries (tolerate missing)
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT jobid, jobname FROM cron.job
           WHERE jobname ILIKE 'fsaos%' OR command ILIKE '%fsaos_ingest_sweep%'
  LOOP
    PERFORM cron.unschedule(r.jobid);
  END LOOP;
END $$;

-- Schedule v8 sweep every minute, invoking the current definition
SELECT cron.schedule(
  'fsaos_ingest_sweep_v8',
  '* * * * *',
  $$SELECT public.fsaos_ingest_sweep();$$
);

-- Metrics helper so we can watch drain from the app role
CREATE OR REPLACE FUNCTION public.fsaos_queue_metrics()
RETURNS SETOF pgmq.metrics_result
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
  SELECT * FROM pgmq.metrics('fsaos_ingest');
$$;

REVOKE ALL ON FUNCTION public.fsaos_queue_metrics() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fsaos_queue_metrics() TO authenticated, service_role;