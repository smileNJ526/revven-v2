-- Add storage policies for music-tracks bucket so users can delete their own files
CREATE POLICY "Users can delete their own music tracks from storage"
ON storage.objects FOR DELETE
USING (bucket_id = 'music-tracks' AND (storage.foldername(name))[1] = auth.uid()::text);

-- Also add SELECT policy so public can access music tracks
CREATE POLICY "Public can view music tracks"
ON storage.objects FOR SELECT
USING (bucket_id = 'music-tracks');