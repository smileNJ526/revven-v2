-- 1. Share-slug policies must honour the is_public flag
DROP POLICY IF EXISTS "Anyone can view shared prompts" ON public.prompts;
CREATE POLICY "Anyone can view shared prompts"
ON public.prompts
FOR SELECT
USING (share_slug IS NOT NULL AND is_public = true);

DROP POLICY IF EXISTS "Anyone can view shared photos by slug" ON public.user_images;
CREATE POLICY "Anyone can view shared photos by slug"
ON public.user_images
FOR SELECT
USING (share_slug IS NOT NULL AND is_public = true);

DROP POLICY IF EXISTS "Anyone can view shared videos by slug" ON public.user_videos;
CREATE POLICY "Anyone can view shared videos by slug"
ON public.user_videos
FOR SELECT
USING (share_slug IS NOT NULL AND is_public = true);

-- 2. Ownership registry for async AI jobs (used to block cross-user status polling)
CREATE TABLE IF NOT EXISTS public.ai_job_owners (
  request_id TEXT NOT NULL PRIMARY KEY,
  user_id UUID NOT NULL,
  kind TEXT NOT NULL DEFAULT 'image',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ai_job_owners_user_id_idx ON public.ai_job_owners (user_id);

GRANT SELECT ON public.ai_job_owners TO authenticated;
GRANT ALL ON public.ai_job_owners TO service_role;

ALTER TABLE public.ai_job_owners ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own AI job records"
ON public.ai_job_owners
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);