-- Step 2 (revised): Empty backup table only. Populated incrementally
-- by the edge function as each row is migrated, BEFORE the image_url is replaced.
-- This avoids a 17GB bulk copy that times out at the API gateway.
CREATE TABLE IF NOT EXISTS public.user_images_base64_backup (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL,
  image_url text NOT NULL,
  backed_up_at timestamptz NOT NULL DEFAULT now(),
  migrated_at timestamptz,
  new_url text
);

CREATE INDEX IF NOT EXISTS idx_user_images_base64_backup_user
  ON public.user_images_base64_backup (user_id);

ALTER TABLE public.user_images_base64_backup ENABLE ROW LEVEL SECURITY;
-- No policies = no client access. Service role bypasses RLS.