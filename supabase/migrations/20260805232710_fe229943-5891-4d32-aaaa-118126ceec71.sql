CREATE UNIQUE INDEX IF NOT EXISTS user_images_user_fsaos_ref_key
  ON public.user_images (user_id, fsaos_ref) WHERE fsaos_ref IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS user_videos_user_fsaos_ref_key
  ON public.user_videos (user_id, fsaos_ref) WHERE fsaos_ref IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS user_images_user_image_url_key
  ON public.user_images (user_id, md5(image_url))
  WHERE id NOT IN ('ffccd4b3-4ba7-49e9-a4a8-da22aeba2bab','8f1d4021-7400-43d7-b4de-e3ce09f467bf','1bbab4ea-22d2-46b4-95b0-e02604346873');

CREATE UNIQUE INDEX IF NOT EXISTS user_videos_user_video_url_key
  ON public.user_videos (user_id, md5(video_url))
  WHERE id NOT IN ('4fd82a67-d025-4614-a39c-f8d4fa826dc8','71776e24-e0d9-4adf-ab72-f204cab7be4b','bfffa552-0227-4709-92c4-779fb15ab7c3','3a7603a9-b7d8-426a-8996-474584e1815b','7131f192-4e62-4725-878f-27156d130350','2a08a113-71e7-48ab-a984-f1e0bb3de25c','637bafe5-91fe-4721-8227-43315bfab20a','4847462f-8ecb-4236-8c36-7b7b8a1600c4','d6f8a62c-c04d-49b3-9b50-12cdac050d8b','db81192f-ef9a-4c87-8902-8edf2667fe32');