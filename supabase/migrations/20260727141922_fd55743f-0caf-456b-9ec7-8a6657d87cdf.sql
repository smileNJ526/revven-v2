-- FSAOS M2: halt sweep before insert-verb lifecycle re-emit
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT jobid, jobname FROM cron.job WHERE command ILIKE '%fsaos_ingest_sweep%' LOOP
    PERFORM cron.unschedule(r.jobid);
    RAISE NOTICE 'Unscheduled FSAOS sweep job % (%).', r.jobid, r.jobname;
  END LOOP;
END $$;