-- Add unique constraint on original_track_id + user_id to prevent race condition duplicates
-- First, remove any existing duplicates (keep the earliest)
DELETE FROM music_tracks a
USING music_tracks b
WHERE a.id > b.id
  AND a.original_track_id = b.original_track_id
  AND a.user_id = b.user_id
  AND a.original_track_id IS NOT NULL;

-- Add unique constraint
ALTER TABLE music_tracks ADD CONSTRAINT unique_original_track_per_user 
  UNIQUE (original_track_id, user_id);