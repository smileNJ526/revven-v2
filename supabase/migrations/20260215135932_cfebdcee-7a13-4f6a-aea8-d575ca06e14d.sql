-- Drop overly permissive SELECT policy on user_images that leaks all images to all users
DROP POLICY "Anyone can view images via share link" ON public.user_images;