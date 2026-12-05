-- Create storage bucket for user library images
INSERT INTO storage.buckets (id, name, public)
VALUES ('user-library', 'user-library', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for user-library bucket
CREATE POLICY "Users can upload their own library images"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'user-library' AND
    auth.uid()::text = (storage.foldername(name))[1] AND
    has_role(auth.uid(), 'beast'::app_role)
  );

CREATE POLICY "Users can view their own library images"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'user-library' AND
    (auth.uid()::text = (storage.foldername(name))[1] OR
     EXISTS (
       SELECT 1 FROM public.user_images
       WHERE image_url LIKE '%' || name AND is_public = true
     ))
  );

CREATE POLICY "Users can update their own library images"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'user-library' AND
    auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Users can delete their own library images"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'user-library' AND
    auth.uid()::text = (storage.foldername(name))[1]
  );