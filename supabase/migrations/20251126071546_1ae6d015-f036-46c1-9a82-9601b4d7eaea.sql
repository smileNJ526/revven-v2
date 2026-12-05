-- Make the landing-page-logos bucket public so images can be displayed
UPDATE storage.buckets 
SET public = true 
WHERE id = 'landing-page-logos';