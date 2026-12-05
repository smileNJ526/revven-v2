CREATE EXTENSION IF NOT EXISTS pg_cron;

CREATE OR REPLACE FUNCTION public.cleanup_old_usage_logs()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.usage_logs
  WHERE created_at < now() - interval '30 days';
END;
$$;

SELECT public.cleanup_old_usage_logs();

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'cleanup-old-usage-logs-daily') THEN
    PERFORM cron.unschedule('cleanup-old-usage-logs-daily');
  END IF;
END $$;

SELECT cron.schedule(
  'cleanup-old-usage-logs-daily',
  '0 3 * * *',
  $$SELECT public.cleanup_old_usage_logs();$$
);