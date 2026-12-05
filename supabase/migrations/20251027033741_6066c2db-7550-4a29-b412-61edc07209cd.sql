-- Add thumbnail_url column to trained_loras table
ALTER TABLE public.trained_loras 
ADD COLUMN thumbnail_url text;