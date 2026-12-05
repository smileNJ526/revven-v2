
-- Add share_slug to user_images
ALTER TABLE public.user_images ADD COLUMN IF NOT EXISTS share_slug TEXT UNIQUE;

-- Add share_slug to user_videos
ALTER TABLE public.user_videos ADD COLUMN IF NOT EXISTS share_slug TEXT UNIQUE;

-- Allow public read access for shared photos via share_slug
CREATE POLICY "Anyone can view shared photos by slug"
ON public.user_images
FOR SELECT
USING (share_slug IS NOT NULL);

-- Allow public read access for shared videos via slug
CREATE POLICY "Anyone can view shared videos by slug"
ON public.user_videos
FOR SELECT
USING (share_slug IS NOT NULL);
