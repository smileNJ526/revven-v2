-- Create aurora-audio bucket for Aurora lipsync audio files
INSERT INTO storage.buckets (id, name, public, allowed_mime_types, file_size_limit)
VALUES (
  'aurora-audio',
  'aurora-audio', 
  true,
  ARRAY['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg', 'audio/x-m4a', 'audio/mp4', 'audio/aac'],
  26214400  -- 25MB
);

-- RLS: Authenticated users can upload to their own folder
CREATE POLICY "Users can upload aurora audio"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'aurora-audio' AND (storage.foldername(name))[1] = auth.uid()::text);

-- RLS: Public read access (Aurora needs to fetch the audio)
CREATE POLICY "Public can view aurora audio"
ON storage.objects FOR SELECT TO public
USING (bucket_id = 'aurora-audio');

-- RLS: Users can delete their own files
CREATE POLICY "Users can delete own aurora audio"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'aurora-audio' AND (storage.foldername(name))[1] = auth.uid()::text);