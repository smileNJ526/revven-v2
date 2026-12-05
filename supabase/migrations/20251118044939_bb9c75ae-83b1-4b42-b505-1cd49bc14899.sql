-- Update storage bucket to explicitly allow common document MIME types
UPDATE storage.buckets 
SET allowed_mime_types = ARRAY[
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
  'text/plain',
  'text/markdown',
  'text/csv',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-powerpoint'
]
WHERE id = 'knowledge-base-docs';

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can upload to their KB folders" ON storage.objects;
DROP POLICY IF EXISTS "Users can read their KB documents" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their KB documents" ON storage.objects;

-- Ensure users can upload to their own knowledge base folders
CREATE POLICY "Users can upload to their KB folders"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'knowledge-base-docs' AND
  (storage.foldername(name))[1] IN (
    SELECT kb.id::text 
    FROM knowledge_bases kb 
    WHERE kb.user_id = auth.uid()
  )
);

-- Ensure users can read from their own knowledge base folders
CREATE POLICY "Users can read their KB documents"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'knowledge-base-docs' AND
  (storage.foldername(name))[1] IN (
    SELECT kb.id::text 
    FROM knowledge_bases kb 
    WHERE kb.user_id = auth.uid()
  )
);

-- Ensure users can delete from their own knowledge base folders
CREATE POLICY "Users can delete their KB documents"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'knowledge-base-docs' AND
  (storage.foldername(name))[1] IN (
    SELECT kb.id::text 
    FROM knowledge_bases kb 
    WHERE kb.user_id = auth.uid()
  )
);