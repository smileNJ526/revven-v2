CREATE OR REPLACE FUNCTION public.cleanup_old_chat_jobs()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.chat_jobs
  WHERE status = 'completed'
    AND created_at < now() - interval '2 days';

  DELETE FROM public.chat_jobs
  WHERE status IN ('failed', 'timeout', 'recovered')
    AND created_at < now() - interval '7 days';
END;
$$;