-- Add INSERT policy for authenticated users on user-uploads bucket
CREATE POLICY "Authenticated users can upload to user-uploads"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'user-uploads');

-- Add DELETE policy so users can clean up their temp files
CREATE POLICY "Users can delete their own files in user-uploads"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'user-uploads' AND (storage.foldername(name))[1] = auth.uid()::text);