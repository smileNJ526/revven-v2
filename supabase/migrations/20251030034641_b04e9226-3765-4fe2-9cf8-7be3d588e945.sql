-- Update Presentation Pal tool to include the thumbnail
UPDATE public.tools
SET image_url = '/presentation-pal-thumbnail.png'
WHERE title = 'Presentation Pal';