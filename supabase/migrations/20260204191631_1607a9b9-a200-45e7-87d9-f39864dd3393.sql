-- Create pending_video_jobs table for cross-device video generation persistence
CREATE TABLE public.pending_video_jobs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  task_id TEXT, -- For Sora models
  request_id TEXT, -- For FAL models (Kling/Veo/Aurora)
  model TEXT NOT NULL, -- e.g., "aurora", "kling-text", "veo", "sora2"
  mode TEXT NOT NULL, -- e.g., "lipsync", "text-to-video"
  prompt TEXT, -- User's original prompt
  status TEXT NOT NULL DEFAULT 'pending', -- "pending", "completed", "failed", "expired"
  video_url TEXT, -- Populated when complete
  error_message TEXT, -- Populated if failed
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL
);

-- Create index for efficient user lookups
CREATE INDEX idx_pending_video_jobs_user_id ON public.pending_video_jobs(user_id);
CREATE INDEX idx_pending_video_jobs_status ON public.pending_video_jobs(status);
CREATE INDEX idx_pending_video_jobs_request_id ON public.pending_video_jobs(request_id);
CREATE INDEX idx_pending_video_jobs_task_id ON public.pending_video_jobs(task_id);

-- Enable Row Level Security
ALTER TABLE public.pending_video_jobs ENABLE ROW LEVEL SECURITY;

-- Users can only view their own pending jobs
CREATE POLICY "Users can view their own pending jobs"
ON public.pending_video_jobs
FOR SELECT
USING (auth.uid() = user_id);

-- Users can create their own pending jobs
CREATE POLICY "Users can create their own pending jobs"
ON public.pending_video_jobs
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Users can update their own pending jobs
CREATE POLICY "Users can update their own pending jobs"
ON public.pending_video_jobs
FOR UPDATE
USING (auth.uid() = user_id);

-- Users can delete their own pending jobs
CREATE POLICY "Users can delete their own pending jobs"
ON public.pending_video_jobs
FOR DELETE
USING (auth.uid() = user_id);

-- Service role policy for edge functions to update any job
CREATE POLICY "Service role can manage all pending jobs"
ON public.pending_video_jobs
FOR ALL
USING (auth.jwt() ->> 'role' = 'service_role');

-- Add trigger for automatic timestamp updates
CREATE TRIGGER update_pending_video_jobs_updated_at
BEFORE UPDATE ON public.pending_video_jobs
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Function to cleanup expired jobs
CREATE OR REPLACE FUNCTION public.cleanup_expired_video_jobs()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  UPDATE public.pending_video_jobs
  SET status = 'expired'
  WHERE status = 'pending'
  AND expires_at < now();
  
  -- Delete expired/completed/failed jobs older than 24 hours
  DELETE FROM public.pending_video_jobs
  WHERE status IN ('expired', 'completed', 'failed')
  AND updated_at < now() - interval '24 hours';
END;
$$;