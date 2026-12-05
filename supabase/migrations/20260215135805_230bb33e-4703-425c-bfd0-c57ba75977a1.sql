-- Drop the overly permissive SELECT policy that leaks all videos
DROP POLICY "Anyone can view videos via share link" ON public.user_videos;