-- Create RLS policies for chat-documents bucket
-- Allow users to upload their own documents
CREATE POLICY "Users can upload their own chat documents"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'chat-documents' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- Allow users to read their own documents
CREATE POLICY "Users can read their own chat documents"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'chat-documents' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- Allow users to delete their own documents
CREATE POLICY "Users can delete their own chat documents"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'chat-documents' AND
  (storage.foldername(name))[1] = auth.uid()::text
);