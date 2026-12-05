-- Secure storage buckets that contain user-specific data
-- Keep public: published-landing-pages, style-thumbnails, landing-page-logos, landing-page-previews, post-images, avatars (profile pics are public), prompt-images (shared prompts)
-- Make private: aurora-audio, chat-images, coloring-pages, lora-training, music-tracks, user-images, user_uploads, user-uploads

UPDATE storage.buckets SET public = false 
WHERE id IN (
  'aurora-audio',
  'chat-images', 
  'coloring-pages',
  'lora-training',
  'music-tracks',
  'user-images',
  'user_uploads',
  'user-uploads'
);