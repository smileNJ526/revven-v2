
-- Add kb_id column to conversations for persistent KB selection
ALTER TABLE public.conversations ADD COLUMN IF NOT EXISTS kb_id TEXT DEFAULT NULL;

-- Add attachment_text column to messages to persist extracted document content
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS attachment_text TEXT DEFAULT NULL;
