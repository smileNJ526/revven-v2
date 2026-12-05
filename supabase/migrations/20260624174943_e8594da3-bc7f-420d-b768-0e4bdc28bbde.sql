
-- Allow anyone (including anon) to read a row when they have its share_slug,
-- independent of the is_public flag (which gates Community feed visibility).

DROP POLICY IF EXISTS "Anyone can view shared photos by slug" ON public.user_images;
CREATE POLICY "Anyone can view shared photos by slug"
ON public.user_images FOR SELECT
TO anon, authenticated
USING (share_slug IS NOT NULL);

DROP POLICY IF EXISTS "Anyone can view shared videos by slug" ON public.user_videos;
CREATE POLICY "Anyone can view shared videos by slug"
ON public.user_videos FOR SELECT
TO anon, authenticated
USING (share_slug IS NOT NULL);

DROP POLICY IF EXISTS "Anyone can view shared prompts" ON public.prompts;
CREATE POLICY "Anyone can view shared prompts"
ON public.prompts FOR SELECT
TO anon, authenticated
USING (share_slug IS NOT NULL);

GRANT SELECT ON public.user_images TO anon;
GRANT SELECT ON public.user_videos TO anon;
GRANT SELECT ON public.prompts TO anon;
