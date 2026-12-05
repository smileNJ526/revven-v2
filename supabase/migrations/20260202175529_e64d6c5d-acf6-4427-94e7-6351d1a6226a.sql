-- Create chat_jobs table for async chat completion
CREATE TABLE public.chat_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE CASCADE NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued',
  model TEXT NOT NULL,
  messages JSONB NOT NULL,
  memories JSONB,
  partial_response TEXT DEFAULT '',
  full_response TEXT,
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  metadata JSONB DEFAULT '{}'::jsonb
);

-- Index for polling by user and status
CREATE INDEX idx_chat_jobs_user_status ON public.chat_jobs(user_id, status);

-- Index for conversation lookup
CREATE INDEX idx_chat_jobs_conversation ON public.chat_jobs(conversation_id);

-- Index for worker to find queued jobs
CREATE INDEX idx_chat_jobs_queued ON public.chat_jobs(status, created_at) WHERE status = 'queued';

-- Enable Row Level Security
ALTER TABLE public.chat_jobs ENABLE ROW LEVEL SECURITY;

-- Users can view their own jobs
CREATE POLICY "Users can view own chat jobs" 
  ON public.chat_jobs FOR SELECT 
  USING (auth.uid() = user_id);

-- Users can insert their own jobs
CREATE POLICY "Users can insert own chat jobs" 
  ON public.chat_jobs FOR INSERT 
  WITH CHECK (auth.uid() = user_id);

-- Users can update their own jobs (for cancellation)
CREATE POLICY "Users can update own chat jobs" 
  ON public.chat_jobs FOR UPDATE 
  USING (auth.uid() = user_id);

-- Create cleanup function for stale jobs
CREATE OR REPLACE FUNCTION public.cleanup_stale_chat_jobs()
RETURNS void AS $$
BEGIN
  -- Mark jobs processing for > 10 minutes as timeout
  UPDATE public.chat_jobs
  SET status = 'timeout', 
      error_message = 'Job timed out after 10 minutes',
      completed_at = now()
  WHERE status = 'processing'
  AND started_at < now() - interval '10 minutes';
  
  -- Delete completed/failed/timeout jobs older than 24 hours
  DELETE FROM public.chat_jobs
  WHERE status IN ('completed', 'failed', 'timeout')
  AND created_at < now() - interval '24 hours';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;