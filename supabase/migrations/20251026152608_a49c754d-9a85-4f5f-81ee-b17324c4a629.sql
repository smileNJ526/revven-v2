-- Enable vector extension for embeddings
CREATE EXTENSION IF NOT EXISTS vector;

-- Create chat_memory table with embedding support
CREATE TABLE public.chat_memory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  summary TEXT NOT NULL,
  original_message_id UUID NOT NULL,
  conversation_context TEXT,
  embedding vector(1536),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_message FOREIGN KEY (original_message_id) REFERENCES public.messages(id) ON DELETE CASCADE
);

-- Add index for user queries
CREATE INDEX idx_chat_memory_user_id ON public.chat_memory(user_id);
CREATE INDEX idx_chat_memory_message_id ON public.chat_memory(original_message_id);

-- Enable RLS
ALTER TABLE public.chat_memory ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view their own memories"
  ON public.chat_memory
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own memories"
  ON public.chat_memory
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own memories"
  ON public.chat_memory
  FOR DELETE
  USING (auth.uid() = user_id);