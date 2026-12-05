-- Create public storage bucket for style thumbnails
INSERT INTO storage.buckets (id, name, public)
VALUES ('style-thumbnails', 'style-thumbnails', true);

-- Create RLS policy for public read access
CREATE POLICY "Public read access for style thumbnails"
ON storage.objects FOR SELECT
USING (bucket_id = 'style-thumbnails');