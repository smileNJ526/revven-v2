-- Create knowledge-base-documents storage bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'knowledge-base-documents',
  'knowledge-base-documents',
  false,
  209715200, -- 200MB max file size
  ARRAY[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/msword',
    'text/plain',
    'text/markdown',
    'application/json',
    'text/csv'
  ]
);

-- Create RLS policies for knowledge-base-documents bucket
-- Allow users to upload documents to their own KBs
CREATE POLICY "Users can upload documents to their own KBs"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'knowledge-base-documents' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- Allow users to read documents from their own KBs
CREATE POLICY "Users can read documents from their own KBs"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'knowledge-base-documents' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- Allow users to delete documents from their own KBs
CREATE POLICY "Users can delete documents from their own KBs"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'knowledge-base-documents' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- Allow service role to access all documents (for edge function processing)
CREATE POLICY "Service role can manage all KB documents"
ON storage.objects
FOR ALL
TO service_role
USING (bucket_id = 'knowledge-base-documents')
WITH CHECK (bucket_id = 'knowledge-base-documents');