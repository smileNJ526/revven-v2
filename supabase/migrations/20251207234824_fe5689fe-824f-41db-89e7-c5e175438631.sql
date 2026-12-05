-- Create user_videos table for storing generated video files
CREATE TABLE public.user_videos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  video_url TEXT NOT NULL,
  thumbnail_url TEXT,
  prompt_used TEXT,
  model_used TEXT,
  duration_seconds INTEGER,
  is_public BOOLEAN DEFAULT false,
  download_count INTEGER DEFAULT 0,
  workspace_id UUID,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.user_videos ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view their own videos"
  ON public.user_videos FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own videos"
  ON public.user_videos FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own videos"
  ON public.user_videos FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own videos"
  ON public.user_videos FOR DELETE
  USING (auth.uid() = user_id);

CREATE POLICY "Service role can insert user_videos"
  ON public.user_videos FOR INSERT
  WITH CHECK (true);

-- Index for faster queries
CREATE INDEX idx_user_videos_user_id ON public.user_videos(user_id);
CREATE INDEX idx_user_videos_created_at ON public.user_videos(created_at DESC);