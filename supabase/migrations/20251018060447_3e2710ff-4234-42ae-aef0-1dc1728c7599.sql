-- Ensure the Sora 2 tool has the correct thumbnail path
UPDATE public.tools
SET image_url = '/sora-2-thumbnail.png'
WHERE title = 'Sora 2 Prompt Creator';