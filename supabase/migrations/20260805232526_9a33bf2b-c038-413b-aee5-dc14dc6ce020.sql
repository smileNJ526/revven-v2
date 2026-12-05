-- 1. fsaos_ref column
ALTER TABLE public.user_images ADD COLUMN IF NOT EXISTS fsaos_ref text;
ALTER TABLE public.user_videos ADD COLUMN IF NOT EXISTS fsaos_ref text;

-- 2. Backup table for pre-clean losers (unprotected duplicate groups only, keep oldest)
CREATE TABLE IF NOT EXISTS public.fsaos_dedupe_backup_20260805 (
  backup_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_table text NOT NULL,
  row_id uuid NOT NULL,
  user_id uuid NOT NULL,
  url text,
  row_data jsonb NOT NULL,
  backed_up_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.fsaos_dedupe_backup_20260805 TO service_role;
ALTER TABLE public.fsaos_dedupe_backup_20260805 ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read dedupe backup" ON public.fsaos_dedupe_backup_20260805
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

INSERT INTO public.fsaos_dedupe_backup_20260805 (source_table, row_id, user_id, url, row_data)
SELECT 'user_images', l.id, l.user_id, l.image_url, to_jsonb(l)
FROM (
  SELECT ui.*,
    row_number() OVER (PARTITION BY ui.user_id, ui.image_url ORDER BY ui.created_at, ui.id) rn,
    count(*) OVER (PARTITION BY ui.user_id, ui.image_url) grp_n,
    count(*) FILTER (WHERE ui.share_slug IS NOT NULL OR ui.is_public
      OR EXISTS (SELECT 1 FROM public.image_tags t WHERE t.image_id = ui.id)
      OR EXISTS (SELECT 1 FROM public.pack_items p WHERE p.image_id = ui.id))
      OVER (PARTITION BY ui.user_id, ui.image_url) prot_n
  FROM public.user_images ui
) l
WHERE l.grp_n > 1 AND l.prot_n = 0 AND l.rn > 1
ON CONFLICT DO NOTHING;

INSERT INTO public.fsaos_dedupe_backup_20260805 (source_table, row_id, user_id, url, row_data)
SELECT 'user_videos', l.id, l.user_id, l.video_url, to_jsonb(l)
FROM (
  SELECT uv.*,
    row_number() OVER (PARTITION BY uv.user_id, uv.video_url ORDER BY uv.created_at, uv.id) rn,
    count(*) OVER (PARTITION BY uv.user_id, uv.video_url) grp_n,
    count(*) FILTER (WHERE uv.share_slug IS NOT NULL OR uv.is_public)
      OVER (PARTITION BY uv.user_id, uv.video_url) prot_n
  FROM public.user_videos uv
) l
WHERE l.grp_n > 1 AND l.prot_n = 0 AND l.rn > 1
ON CONFLICT DO NOTHING;

-- 3. Read-back SELECT policies for owners
DROP POLICY IF EXISTS "owners can read their images" ON public.user_images;
CREATE POLICY "owners can read their images" ON public.user_images
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "owners can read their videos" ON public.user_videos;
CREATE POLICY "owners can read their videos" ON public.user_videos
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- 4. URL helper execute grant
GRANT EXECUTE ON FUNCTION public.fsaos_build_url(text, jsonb) TO authenticated;