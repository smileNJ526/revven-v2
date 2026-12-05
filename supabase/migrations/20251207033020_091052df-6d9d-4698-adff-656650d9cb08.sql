-- Enable realtime for forum_threads only (others already enabled)
ALTER PUBLICATION supabase_realtime ADD TABLE public.forum_threads;