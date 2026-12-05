-- Create storage bucket for temporary upscale uploads
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'user-uploads',
  'user-uploads', 
  true,
  52428800, -- 50MB limit
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO NOTHING;

-- RLS policy for uploading (service role can upload)
CREATE POLICY "Service role can upload" ON storage.objects
FOR INSERT 
TO service_role
WITH CHECK (bucket_id = 'user-uploads');

-- RLS policy for public read access
CREATE POLICY "Public read access for user-uploads" ON storage.objects
FOR SELECT 
TO public
USING (bucket_id = 'user-uploads');