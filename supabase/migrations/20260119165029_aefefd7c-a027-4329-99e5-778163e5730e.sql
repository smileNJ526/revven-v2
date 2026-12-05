-- Create music_tracks table for persisting generated music
CREATE TABLE public.music_tracks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  title TEXT NOT NULL,
  prompt TEXT,
  tags TEXT,
  audio_url TEXT NOT NULL,
  image_url TEXT,
  duration NUMERIC DEFAULT 0,
  task_id TEXT,
  original_track_id TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.music_tracks ENABLE ROW LEVEL SECURITY;

-- Users can view their own tracks
CREATE POLICY "Users can view their own music tracks"
  ON public.music_tracks
  FOR SELECT
  USING (auth.uid() = user_id);

-- Users can insert their own tracks
CREATE POLICY "Users can insert their own music tracks"
  ON public.music_tracks
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Users can delete their own tracks
CREATE POLICY "Users can delete their own music tracks"
  ON public.music_tracks
  FOR DELETE
  USING (auth.uid() = user_id);

-- Create index for faster user queries
CREATE INDEX idx_music_tracks_user_id ON public.music_tracks(user_id);
CREATE INDEX idx_music_tracks_created_at ON public.music_tracks(created_at DESC);