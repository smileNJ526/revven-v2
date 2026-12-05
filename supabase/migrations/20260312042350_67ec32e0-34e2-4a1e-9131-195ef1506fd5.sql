
-- Make lora-training bucket public
UPDATE storage.buckets SET public = true WHERE id = 'lora-training';

-- Add SELECT RLS policy for authenticated users (if not exists)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'storage' AND tablename = 'objects' 
    AND policyname = 'Allow authenticated read access on lora-training'
  ) THEN
    CREATE POLICY "Allow authenticated read access on lora-training"
    ON storage.objects FOR SELECT TO authenticated
    USING (bucket_id = 'lora-training');
  END IF;
END $$;

-- Reset broken thumbnail URLs pointing to lora-training
UPDATE public.trained_loras 
SET thumbnail_url = NULL 
WHERE thumbnail_url LIKE '%/lora-training/%';
