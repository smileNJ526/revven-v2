-- Partial index to make finding base64 rows fast.
-- Without this, every batch query times out scanning ~tens of thousands of rows
-- with 17GB of data inline. With it, we can locate base64 rows in milliseconds.
CREATE INDEX IF NOT EXISTS idx_user_images_base64_pending
  ON public.user_images (created_at)
  WHERE image_url LIKE 'data:%';