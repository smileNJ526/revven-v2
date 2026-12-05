
-- Add soft delete support to conversations
ALTER TABLE public.conversations ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE DEFAULT NULL;

-- Create index for filtering active conversations
CREATE INDEX IF NOT EXISTS idx_conversations_deleted_at ON public.conversations (deleted_at) WHERE deleted_at IS NULL;

-- Create a function to permanently delete conversations older than 30 days
CREATE OR REPLACE FUNCTION public.cleanup_deleted_conversations()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.conversations
  WHERE deleted_at IS NOT NULL
  AND deleted_at < NOW() - INTERVAL '30 days';
END;
$$;
