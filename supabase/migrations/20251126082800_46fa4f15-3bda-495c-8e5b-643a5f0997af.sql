-- Create the published-landing-pages storage bucket if it doesn't exist
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('published-landing-pages', 'published-landing-pages', true, 10485760, ARRAY['text/html'])
ON CONFLICT (id) DO UPDATE SET
  public = true,
  allowed_mime_types = ARRAY['text/html'];

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Public read access for published landing pages" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload landing pages" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update landing pages" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete landing pages" ON storage.objects;

-- Create storage policies for the published landing pages bucket
CREATE POLICY "Public read access for published landing pages"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'published-landing-pages');

CREATE POLICY "Authenticated users can upload landing pages"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'published-landing-pages');

CREATE POLICY "Authenticated users can update landing pages"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'published-landing-pages');

CREATE POLICY "Authenticated users can delete landing pages"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'published-landing-pages');