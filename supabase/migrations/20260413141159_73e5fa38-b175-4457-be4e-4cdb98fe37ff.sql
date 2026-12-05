SELECT cron.unschedule('reset-marc-video-limit-may');

SELECT cron.schedule(
  'reset-marc-video-limit-may',
  '0 0 1 5 *',
  $$
    DELETE FROM public.user_video_plans WHERE user_id = 'a8fdb966-84d5-4c60-a98e-b88cb6cf056e';
    SELECT cron.unschedule('reset-marc-video-limit-may');
  $$
);