CREATE OR REPLACE FUNCTION public.cleanup_expired_video_jobs()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE public.pending_video_jobs
  SET status = 'expired'
  WHERE status = 'pending'
  AND expires_at < now();
  
  -- Delete expired/completed/failed jobs older than 72 hours (was 24 hours)
  DELETE FROM public.pending_video_jobs
  WHERE status IN ('expired', 'completed', 'failed')
  AND updated_at < now() - interval '72 hours';
END;
$function$;