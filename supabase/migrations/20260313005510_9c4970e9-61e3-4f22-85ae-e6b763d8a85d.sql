-- Create user-videos storage bucket for permanent video storage
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('user-videos', 'user-videos', true, 524288000)
ON CONFLICT (id) DO NOTHING;

-- Allow authenticated users to upload to their own folder
CREATE POLICY "Users can upload videos to own folder"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'user-videos' 
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Allow public read access since bucket is public
CREATE POLICY "Public read access for user-videos"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'user-videos');

-- Allow users to delete their own videos
CREATE POLICY "Users can delete own videos"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'user-videos'
  AND (storage.foldername(name))[1] = auth.uid()::text
);