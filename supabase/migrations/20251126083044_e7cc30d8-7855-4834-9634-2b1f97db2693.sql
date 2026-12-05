-- Update the published-landing-pages bucket to allow both text/html and text/html with charset
UPDATE storage.buckets 
SET allowed_mime_types = ARRAY['text/html', 'text/html; charset=utf-8']
WHERE id = 'published-landing-pages';