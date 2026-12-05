-- Drop existing restrictive policy
DROP POLICY IF EXISTS "Users can upload their own images" ON storage.objects;

-- Create simpler policy that allows authenticated users to upload to user-images bucket
CREATE POLICY "Authenticated users can upload images"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'user-images');