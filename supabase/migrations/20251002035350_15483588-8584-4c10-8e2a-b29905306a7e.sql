-- Create storage bucket for prompt images
INSERT INTO storage.buckets (id, name, public)
VALUES ('prompt-images', 'prompt-images', true);

-- Add image_url column to prompts table
ALTER TABLE public.prompts
ADD COLUMN image_url text;

-- Add image_url column to top_prompts table
ALTER TABLE public.top_prompts
ADD COLUMN image_url text;

-- Storage policies for prompt-images bucket
CREATE POLICY "Users can upload their own prompt images"
ON storage.objects
FOR INSERT
WITH CHECK (
  bucket_id = 'prompt-images' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Anyone can view prompt images"
ON storage.objects
FOR SELECT
USING (bucket_id = 'prompt-images');

CREATE POLICY "Users can delete their own prompt images"
ON storage.objects
FOR DELETE
USING (
  bucket_id = 'prompt-images' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Admins can upload prompt images for library"
ON storage.objects
FOR INSERT
WITH CHECK (
  bucket_id = 'prompt-images' AND
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.is_admin = true
  )
);