-- Fix warn-level security issues

-- 1. Add format validation for invite codes (INPUT_VALIDATION)
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'invite_codes_code_format'
  ) THEN
    ALTER TABLE public.invite_codes 
    ADD CONSTRAINT invite_codes_code_format 
    CHECK (code ~ '^[A-Z0-9-]{6,20}$');
  END IF;
END $$;

-- 2. Make storage buckets private (STORAGE_EXPOSURE)
UPDATE storage.buckets 
SET public = false 
WHERE id IN ('user-library', 'prompt-images');

-- 3. Drop any existing RLS policies for these buckets to start fresh
DROP POLICY IF EXISTS "Users can view their own files in user-library" ON storage.objects;
DROP POLICY IF EXISTS "Users can upload to their own folder in user-library" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their own files in user-library" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own files in user-library" ON storage.objects;
DROP POLICY IF EXISTS "Users can view their own prompt images" ON storage.objects;
DROP POLICY IF EXISTS "Users can upload their own prompt images" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their own prompt images" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own prompt images" ON storage.objects;

-- 4. Create RLS policies for user-library bucket
CREATE POLICY "Users can view their own files in user-library"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'user-library' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can upload to their own folder in user-library"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'user-library' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can update their own files in user-library"
ON storage.objects FOR UPDATE
USING (
  bucket_id = 'user-library' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can delete their own files in user-library"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'user-library' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- 5. Create RLS policies for prompt-images bucket
CREATE POLICY "Users can view their own prompt images"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'prompt-images' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can upload their own prompt images"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'prompt-images' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can update their own prompt images"
ON storage.objects FOR UPDATE
USING (
  bucket_id = 'prompt-images' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can delete their own prompt images"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'prompt-images' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);