-- Add Transcription Tool
INSERT INTO tools (
  id,
  title,
  description,
  system_prompt,
  image_url,
  is_active
) VALUES (
  gen_random_uuid(),
  'Audio Transcription',
  'Transcribe audio from URLs, uploaded files, or live recordings using AI-powered speech recognition.',
  'You are a helpful assistant that helps users transcribe audio content. You can accept audio URLs, uploaded files, or live recordings and convert them to text using advanced speech recognition.',
  'https://images.unsplash.com/photo-1589903308904-1010c2294adc?w=800&auto=format&fit=crop',
  true
);