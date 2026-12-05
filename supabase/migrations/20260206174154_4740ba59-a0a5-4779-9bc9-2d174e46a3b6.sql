-- Create pending_music_jobs table for persistent job queue
CREATE TABLE public.pending_music_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  task_id TEXT,
  prompt TEXT,
  style TEXT,
  title TEXT,
  custom_mode BOOLEAN DEFAULT false,
  instrumental BOOLEAN DEFAULT false,
  status TEXT NOT NULL DEFAULT 'pending',
  provider_status TEXT,
  audio_url TEXT,
  error_message TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT (now() + interval '24 hours')
);

-- Index for efficient user queries
CREATE INDEX idx_pending_music_jobs_user_status ON pending_music_jobs(user_id, status);

-- Enable RLS
ALTER TABLE pending_music_jobs ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Users can view own music jobs"
  ON pending_music_jobs FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own music jobs"
  ON pending_music_jobs FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own music jobs"
  ON pending_music_jobs FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own music jobs"
  ON pending_music_jobs FOR DELETE
  USING (auth.uid() = user_id);

-- Trigger to update updated_at
CREATE TRIGGER update_pending_music_jobs_updated_at
  BEFORE UPDATE ON pending_music_jobs
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();