-- Add SELECT and DELETE policies for chat-documents bucket (INSERT already added)
CREATE POLICY "Users can read chat documents"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'chat-documents' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users can delete chat documents"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'chat-documents' AND (storage.foldername(name))[1] = auth.uid()::text);