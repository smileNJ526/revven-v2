-- Add missing DELETE policy for chat-images bucket
DROP POLICY IF EXISTS "Users can delete their own chat images" ON storage.objects;
DROP POLICY IF EXISTS "chat_images_delete" ON storage.objects;

CREATE POLICY "chat_images_delete"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'chat-images' AND (storage.foldername(name))[1] = auth.uid()::text);