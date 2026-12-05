DROP POLICY IF EXISTS "Anyone can view shared photos by slug" ON public.user_images;
CREATE POLICY "Anyone can view shared photos by slug"
ON public.user_images
FOR SELECT
USING (share_slug IS NOT NULL AND is_public = true);