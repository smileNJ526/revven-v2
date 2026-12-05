
-- 1. form_submissions: allow owners to delete
DROP POLICY IF EXISTS "Owners can delete submissions" ON public.form_submissions;
CREATE POLICY "Owners can delete submissions"
ON public.form_submissions
FOR DELETE
TO authenticated
USING (landing_page_id IN (SELECT id FROM public.landing_page_projects WHERE user_id = auth.uid()));

-- 2. published-landing-pages bucket: enforce ownership on update/delete via folder prefix
DROP POLICY IF EXISTS "Authenticated users can delete landing pages" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update landing pages" ON storage.objects;
CREATE POLICY "Owners can delete their landing pages"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'published-landing-pages' AND (storage.foldername(name))[1] = (auth.uid())::text);
CREATE POLICY "Owners can update their landing pages"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'published-landing-pages' AND (storage.foldername(name))[1] = (auth.uid())::text);

-- 3. user-images bucket INSERT: require folder = uid
DROP POLICY IF EXISTS "Authenticated users can upload images" ON storage.objects;
CREATE POLICY "Users can upload to own user-images folder"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'user-images' AND (storage.foldername(name))[1] = (auth.uid())::text);

-- 4. user-uploads bucket: remove overly permissive INSERT policy
DROP POLICY IF EXISTS "Authenticated users can upload to user-uploads" ON storage.objects;

-- 5. Restrict gamification tables to authenticated only (still supports leaderboard, blocks anon enumeration)
DROP POLICY IF EXISTS "User badges are viewable by everyone" ON public.user_badges;
DROP POLICY IF EXISTS "Anyone can view user badges" ON public.user_badges;
DROP POLICY IF EXISTS "Public can view user badges" ON public.user_badges;
CREATE POLICY "Authenticated users can view user badges"
ON public.user_badges FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "User streaks are viewable by everyone" ON public.user_streaks;
DROP POLICY IF EXISTS "Anyone can view user streaks" ON public.user_streaks;
DROP POLICY IF EXISTS "Public can view user streaks" ON public.user_streaks;
CREATE POLICY "Authenticated users can view user streaks"
ON public.user_streaks FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "User XP is viewable by everyone" ON public.user_xp;
DROP POLICY IF EXISTS "Anyone can view user xp" ON public.user_xp;
DROP POLICY IF EXISTS "Public can view user xp" ON public.user_xp;
CREATE POLICY "Authenticated users can view user xp"
ON public.user_xp FOR SELECT TO authenticated USING (true);

-- Revoke anon SELECT to ensure no anonymous access
REVOKE SELECT ON public.user_badges FROM anon;
REVOKE SELECT ON public.user_streaks FROM anon;
REVOKE SELECT ON public.user_xp FROM anon;
