
-- 1. Storage: restrict private buckets to owner-scoped read access
DROP POLICY IF EXISTS "Public can view aurora audio" ON storage.objects;
CREATE POLICY "Users can read own aurora audio"
ON storage.objects FOR SELECT
USING (bucket_id = 'aurora-audio' AND (storage.foldername(name))[1] = (auth.uid())::text);

DROP POLICY IF EXISTS "Anyone can view user-uploads" ON storage.objects;
DROP POLICY IF EXISTS "Public read access for user-uploads" ON storage.objects;
CREATE POLICY "Users can read own files in user-uploads"
ON storage.objects FOR SELECT
USING (bucket_id = 'user-uploads' AND (storage.foldername(name))[1] = (auth.uid())::text);

-- user_uploads already has owner-scoped read; drop the public one
DROP POLICY IF EXISTS "Public can view user uploads" ON storage.objects;

-- 2. Share-slug policies: require is_public = true alongside share_slug
DROP POLICY IF EXISTS "Anyone can view shared coloring books by slug" ON public.coloring_book_projects;
CREATE POLICY "Anyone can view shared coloring books by slug"
ON public.coloring_book_projects FOR SELECT
USING (share_slug IS NOT NULL AND is_public = true);

DROP POLICY IF EXISTS "Anyone can view shared ebooks by slug" ON public.ebook_projects;
CREATE POLICY "Anyone can view shared ebooks by slug"
ON public.ebook_projects FOR SELECT
USING (share_slug IS NOT NULL AND is_public = true);

DROP POLICY IF EXISTS "Anyone can view shared videos by slug" ON public.user_videos;
CREATE POLICY "Anyone can view shared videos by slug"
ON public.user_videos FOR SELECT
USING (share_slug IS NOT NULL AND is_public = true);

DROP POLICY IF EXISTS "Anyone can view shared prompts" ON public.prompts;
CREATE POLICY "Anyone can view shared prompts"
ON public.prompts FOR SELECT
USING (share_slug IS NOT NULL AND is_public = true);

-- 3. Tools: require authentication to read (system_prompt is sensitive)
DROP POLICY IF EXISTS "Anyone can view active tools" ON public.tools;
CREATE POLICY "Authenticated users can view active tools"
ON public.tools FOR SELECT
TO authenticated
USING (is_active = true);

-- 4. password_reset_tokens: explicit deny policies for anon and authenticated
DROP POLICY IF EXISTS "Deny anon access to reset tokens" ON public.password_reset_tokens;
DROP POLICY IF EXISTS "Deny authenticated access to reset tokens" ON public.password_reset_tokens;
CREATE POLICY "Deny anon access to reset tokens"
ON public.password_reset_tokens FOR ALL
TO anon
USING (false) WITH CHECK (false);
CREATE POLICY "Deny authenticated access to reset tokens"
ON public.password_reset_tokens FOR ALL
TO authenticated
USING (false) WITH CHECK (false);
