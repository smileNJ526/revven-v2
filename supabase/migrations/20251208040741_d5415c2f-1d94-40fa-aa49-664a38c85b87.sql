-- Add RLS policies for user-uploads bucket
CREATE POLICY "Users can upload to user-uploads bucket"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'user-uploads' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users can update their uploads in user-uploads bucket"
ON storage.objects
FOR UPDATE
TO authenticated
USING (bucket_id = 'user-uploads' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Anyone can view user-uploads"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'user-uploads');