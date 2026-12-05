-- Add images column to messages table to persist uploaded images
ALTER TABLE public.messages 
ADD COLUMN images jsonb DEFAULT '[]'::jsonb;