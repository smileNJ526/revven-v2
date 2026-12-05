
-- Create storage policies for user_uploads bucket
-- Allow authenticated users to upload files
CREATE POLICY "Users can upload files to user_uploads"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'user_uploads' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Allow users to read their own uploaded files
CREATE POLICY "Users can read their own files in user_uploads"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'user_uploads' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Allow users to update their own files
CREATE POLICY "Users can update their own files in user_uploads"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'user_uploads' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Allow users to delete their own files
CREATE POLICY "Users can delete their own files in user_uploads"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'user_uploads' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);
