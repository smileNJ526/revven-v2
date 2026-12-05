-- Add RLS policies for knowledge-base-docs storage bucket

-- Allow users to upload files to their own KBs
CREATE POLICY "Users can upload to their own KBs"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'knowledge-base-docs'
  AND (storage.foldername(name))[1] IN (
    SELECT id::text
    FROM knowledge_bases
    WHERE user_id = auth.uid()
  )
);

-- Allow users to view files from KBs they own
CREATE POLICY "Users can view files from their own KBs"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'knowledge-base-docs'
  AND (storage.foldername(name))[1] IN (
    SELECT id::text
    FROM knowledge_bases
    WHERE user_id = auth.uid()
  )
);

-- Allow users to view files from shared workspace KBs
CREATE POLICY "Users can view files from shared workspace KBs"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'knowledge-base-docs'
  AND (storage.foldername(name))[1] IN (
    SELECT id::text
    FROM knowledge_bases
    WHERE is_shared = true
    AND workspace_id IN (
      SELECT workspace_id
      FROM workspace_members
      WHERE user_id = auth.uid()
    )
  )
);

-- Allow users to delete files from their own KBs
CREATE POLICY "Users can delete files from their own KBs"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'knowledge-base-docs'
  AND (storage.foldername(name))[1] IN (
    SELECT id::text
    FROM knowledge_bases
    WHERE user_id = auth.uid()
  )
);