-- 1. Back up the 11 unprotected losers
INSERT INTO public.fsaos_dedupe_backup_20260805 (source_table, row_id, user_id, url, row_data)
SELECT 'user_images', i.id, i.user_id, i.image_url, to_jsonb(i)
FROM public.user_images i
WHERE i.id IN (
  'ad354ff2-7b21-4628-b07e-67455b155549',
  'ffccd4b3-4ba7-49e9-a4a8-da22aeba2bab'
);

INSERT INTO public.fsaos_dedupe_backup_20260805 (source_table, row_id, user_id, url, row_data)
SELECT 'user_videos', v.id, v.user_id, v.video_url, to_jsonb(v)
FROM public.user_videos v
WHERE v.id IN (
  '71776e24-e0d9-4adf-ab72-f204cab7be4b',
  '8278611b-b481-4959-861f-ac5eb1e184dd',
  '9a01f677-acfe-4e52-bf0c-a998c558de64',
  '696197e5-1e1d-44da-941e-4e0fc2f762fc',
  '71f8334e-0c70-4587-a4bb-d33342ec666e',
  '3d50feb7-d3e8-4981-9c0c-63f50d736a36',
  'a5712710-e298-47cf-8327-15d1df9fff9e',
  '0decbf45-de9e-4248-b943-fe9e081cff8c',
  '637bafe5-91fe-4721-8227-43315bfab20a'
);

-- 2. Delete them
DELETE FROM public.user_images WHERE id IN (
  'ad354ff2-7b21-4628-b07e-67455b155549',
  'ffccd4b3-4ba7-49e9-a4a8-da22aeba2bab'
);

DELETE FROM public.user_videos WHERE id IN (
  '71776e24-e0d9-4adf-ab72-f204cab7be4b',
  '8278611b-b481-4959-861f-ac5eb1e184dd',
  '9a01f677-acfe-4e52-bf0c-a998c558de64',
  '696197e5-1e1d-44da-941e-4e0fc2f762fc',
  '71f8334e-0c70-4587-a4bb-d33342ec666e',
  '3d50feb7-d3e8-4981-9c0c-63f50d736a36',
  'a5712710-e298-47cf-8327-15d1df9fff9e',
  '0decbf45-de9e-4248-b943-fe9e081cff8c',
  '637bafe5-91fe-4721-8227-43315bfab20a'
);

-- 3. Rebuild the URL uniqueness indexes: total minus the two permanent pairs
DROP INDEX IF EXISTS public.user_images_user_image_url_key;
CREATE UNIQUE INDEX user_images_user_image_url_key
  ON public.user_images (user_id, md5(image_url))
  WHERE id <> ALL (ARRAY[
    '41af8f53-d82f-41c0-992d-149730cf7545'::uuid,
    '1bbab4ea-22d2-46b4-95b0-e02604346873'::uuid
  ]);

DROP INDEX IF EXISTS public.user_videos_user_video_url_key;
CREATE UNIQUE INDEX user_videos_user_video_url_key
  ON public.user_videos (user_id, md5(video_url))
  WHERE id <> ALL (ARRAY[
    '72012825-d057-45d0-850c-1260a15f9169'::uuid,
    'bfffa552-0227-4709-92c4-779fb15ab7c3'::uuid
  ]);