-- Make the music-tracks bucket public so audio files can be played
UPDATE storage.buckets SET public = true WHERE id = 'music-tracks';
