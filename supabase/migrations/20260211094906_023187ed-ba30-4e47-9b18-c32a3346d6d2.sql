-- Fix file size limit to 200MB (in bytes)
UPDATE storage.buckets 
SET file_size_limit = 209715200,
    allowed_mime_types = ARRAY[
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/msword',
      'text/plain',
      'text/markdown',
      'text/csv',
      'text/x-csv',
      'application/csv',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/octet-stream',
      'application/x-cfb',
      'application/zip'
    ]
WHERE id = 'knowledge-base-docs';

-- Remove conflicting RLS policies that check auth.uid() as folder 
-- (upload path is kbId/filename, not userId/filename)
DROP POLICY IF EXISTS "kb_docs_insert" ON storage.objects;
DROP POLICY IF EXISTS "kb_docs_select" ON storage.objects;
DROP POLICY IF EXISTS "kb_docs_update" ON storage.objects;
DROP POLICY IF EXISTS "kb_docs_delete" ON storage.objects;

-- Remove duplicate insert policy
DROP POLICY IF EXISTS "Users can upload to their KB folders" ON storage.objects;

-- Ensure service role can access for edge function processing
-- (The existing "Users can upload to their own KBs" and "Users can view files from their own KBs" policies are correct)
