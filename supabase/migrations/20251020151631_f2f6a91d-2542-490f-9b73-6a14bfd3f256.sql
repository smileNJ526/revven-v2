-- Make the prompt-images bucket public so thumbnails can be accessed
UPDATE storage.buckets 
SET public = true 
WHERE name = 'prompt-images';