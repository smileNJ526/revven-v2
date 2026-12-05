-- =============================================================================
-- CONSOLIDATED IDEMPOTENT STORAGE POLICIES MIGRATION
-- This migration ensures all required storage policies exist for all buckets.
-- Using DROP IF EXISTS + CREATE pattern for idempotency.
-- =============================================================================

-- ============================================================================
-- CHAT-DOCUMENTS BUCKET (Private - user-scoped access)
-- ============================================================================
DROP POLICY IF EXISTS "Users can upload chat documents" ON storage.objects;
DROP POLICY IF EXISTS "Users can read chat documents" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete chat documents" ON storage.objects;
DROP POLICY IF EXISTS "Users can upload their own chat documents" ON storage.objects;
DROP POLICY IF EXISTS "Users can read their own chat documents" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own chat documents" ON storage.objects;

CREATE POLICY "chat_documents_insert"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'chat-documents' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "chat_documents_select"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'chat-documents' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "chat_documents_delete"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'chat-documents' AND (storage.foldername(name))[1] = auth.uid()::text);

-- ============================================================================
-- KNOWLEDGE-BASE-DOCS BUCKET (Private - user-scoped access)
-- ============================================================================
DROP POLICY IF EXISTS "Users can upload their own KB documents" ON storage.objects;
DROP POLICY IF EXISTS "Users can view their own KB documents" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their own KB documents" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own KB documents" ON storage.objects;
DROP POLICY IF EXISTS "Users can read their KB documents" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their KB documents" ON storage.objects;

CREATE POLICY "kb_docs_insert"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'knowledge-base-docs' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "kb_docs_select"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'knowledge-base-docs' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "kb_docs_update"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'knowledge-base-docs' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "kb_docs_delete"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'knowledge-base-docs' AND (storage.foldername(name))[1] = auth.uid()::text);

-- ============================================================================
-- USER-LIBRARY BUCKET (Private - user-scoped access)
-- ============================================================================
DROP POLICY IF EXISTS "Users can view their own files in user-library" ON storage.objects;
DROP POLICY IF EXISTS "Users can upload to their own folder in user-library" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their own files in user-library" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own files in user-library" ON storage.objects;

CREATE POLICY "user_library_insert"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'user-library' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "user_library_select"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'user-library' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "user_library_update"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'user-library' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "user_library_delete"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'user-library' AND (storage.foldername(name))[1] = auth.uid()::text);

-- ============================================================================
-- LORA-TRAINING BUCKET (Private - user-scoped access)
-- ============================================================================
DROP POLICY IF EXISTS "Users can upload their own training images" ON storage.objects;
DROP POLICY IF EXISTS "Users can view their own training images" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own training images" ON storage.objects;

CREATE POLICY "lora_training_insert"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'lora-training' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "lora_training_select"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'lora-training' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "lora_training_delete"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'lora-training' AND (storage.foldername(name))[1] = auth.uid()::text);

-- ============================================================================
-- Create infrastructure health check function (admin only)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.check_storage_infrastructure()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result jsonb;
  buckets_check jsonb;
  policies_check jsonb;
  missing_buckets text[];
  missing_policies text[];
  required_buckets text[] := ARRAY[
    'avatars', 'chat-documents', 'chat-images', 'knowledge-base-docs',
    'landing-page-logos', 'landing-page-previews', 'lora-training',
    'music-tracks', 'post-images', 'prompt-images', 'published-landing-pages',
    'style-thumbnails', 'user-images', 'user-library', 'user-uploads', 'user_uploads'
  ];
  bucket_name text;
BEGIN
  -- Check if caller is admin
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Unauthorized: Admin access required';
  END IF;

  -- Check for missing buckets
  SELECT array_agg(rb) INTO missing_buckets
  FROM unnest(required_buckets) rb
  WHERE NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id = rb);

  -- Get existing buckets
  SELECT jsonb_agg(jsonb_build_object('id', id, 'name', name, 'public', public))
  INTO buckets_check
  FROM storage.buckets;

  -- Get policy count per bucket
  SELECT jsonb_object_agg(
    bucket_id,
    policy_count
  ) INTO policies_check
  FROM (
    SELECT 
      COALESCE(
        (regexp_matches(qual::text, '''([^'']+)'''))[1],
        'unknown'
      ) as bucket_id,
      COUNT(*) as policy_count
    FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
    GROUP BY bucket_id
  ) sub;

  result := jsonb_build_object(
    'status', CASE WHEN missing_buckets IS NULL OR array_length(missing_buckets, 1) IS NULL THEN 'healthy' ELSE 'issues_found' END,
    'timestamp', now(),
    'buckets', jsonb_build_object(
      'total', (SELECT COUNT(*) FROM storage.buckets),
      'missing', COALESCE(missing_buckets, ARRAY[]::text[]),
      'list', buckets_check
    ),
    'policies', jsonb_build_object(
      'total', (SELECT COUNT(*) FROM pg_policies WHERE schemaname = 'storage'),
      'by_bucket', policies_check
    )
  );

  RETURN result;
END;
$$;