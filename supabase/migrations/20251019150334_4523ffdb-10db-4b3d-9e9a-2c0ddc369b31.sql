-- Add cache busting parameter to Hooks On Tap thumbnail
UPDATE tools 
SET image_url = '/hooks-on-tap-thumbnail.png?v=' || extract(epoch from now())::bigint::text 
WHERE title = 'Hooks On Tap';