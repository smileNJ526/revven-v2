-- Create coloring-pages storage bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('coloring-pages', 'coloring-pages', true)
ON CONFLICT (id) DO NOTHING;

-- RLS: Users can upload to their folder
CREATE POLICY "Users upload coloring pages"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'coloring-pages' 
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- RLS: Users can view their pages
CREATE POLICY "Users view own coloring pages"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'coloring-pages' 
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- RLS: Public read access (for export)
CREATE POLICY "Public read coloring pages"
ON storage.objects FOR SELECT TO anon
USING (bucket_id = 'coloring-pages');

-- RLS: Users can delete their pages
CREATE POLICY "Users delete own coloring pages"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'coloring-pages' 
  AND (storage.foldername(name))[1] = auth.uid()::text
);