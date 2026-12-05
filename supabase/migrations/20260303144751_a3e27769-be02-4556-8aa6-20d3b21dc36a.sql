
-- Create storage bucket for ebook chapter images
INSERT INTO storage.buckets (id, name, public)
VALUES ('ebook-images', 'ebook-images', true)
ON CONFLICT (id) DO NOTHING;

-- Allow authenticated users to upload images
CREATE POLICY "Users can upload ebook images"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'ebook-images' AND (storage.foldername(name))[1] = auth.uid()::text);

-- Allow public read access
CREATE POLICY "Public can view ebook images"
ON storage.objects FOR SELECT
USING (bucket_id = 'ebook-images');

-- Allow users to delete their own images
CREATE POLICY "Users can delete own ebook images"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'ebook-images' AND (storage.foldername(name))[1] = auth.uid()::text);
