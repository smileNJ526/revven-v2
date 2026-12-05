-- Make lora-training bucket public so reference images can be accessed by external AI APIs
UPDATE storage.buckets SET public = true WHERE id = 'lora-training';

-- Add a SELECT policy so public access works
CREATE POLICY "Public read access for lora training images"
ON storage.objects FOR SELECT
USING (bucket_id = 'lora-training');