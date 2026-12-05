CREATE OR REPLACE FUNCTION public.cleanup_old_chat_jobs()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.chat_jobs
  WHERE status = 'completed'
    AND created_at < now() - interval '7 days';

  DELETE FROM public.chat_jobs
  WHERE status IN ('failed', 'timeout', 'recovered')
    AND created_at < now() - interval '30 days';
END;
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'cleanup-old-chat-jobs-daily') THEN
    PERFORM cron.unschedule('cleanup-old-chat-jobs-daily');
  END IF;
END $$;

SELECT cron.schedule(
  'cleanup-old-chat-jobs-daily',
  '15 3 * * *',
  $$SELECT public.cleanup_old_chat_jobs();$$
);