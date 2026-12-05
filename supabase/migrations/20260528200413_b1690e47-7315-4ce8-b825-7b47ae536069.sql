-- Long-term chat memory: embedding column on messages
ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS embedding vector(1536),
  ADD COLUMN IF NOT EXISTS embedding_model text;

-- HNSW cosine index for fast semantic search
CREATE INDEX IF NOT EXISTS messages_embedding_idx
  ON public.messages
  USING hnsw (embedding vector_cosine_ops);

-- Rolling summary state on conversations
ALTER TABLE public.conversations
  ADD COLUMN IF NOT EXISTS rolling_summary text,
  ADD COLUMN IF NOT EXISTS summary_up_to_message_id uuid,
  ADD COLUMN IF NOT EXISTS summary_updated_at timestamptz;

-- Semantic search over a single conversation's older messages
CREATE OR REPLACE FUNCTION public.match_conversation_messages(
  query_embedding vector(1536),
  conversation_id_param uuid,
  exclude_message_ids uuid[] DEFAULT ARRAY[]::uuid[],
  match_count int DEFAULT 5,
  min_similarity float DEFAULT 0.75
)
RETURNS TABLE (
  id uuid,
  role text,
  content text,
  created_at timestamptz,
  similarity float
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT
    m.id,
    m.role,
    m.content,
    m.created_at,
    1 - (m.embedding <=> query_embedding) AS similarity
  FROM public.messages m
  WHERE m.conversation_id = conversation_id_param
    AND m.embedding IS NOT NULL
    AND NOT (m.id = ANY(exclude_message_ids))
    AND 1 - (m.embedding <=> query_embedding) >= min_similarity
  ORDER BY m.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;

GRANT EXECUTE ON FUNCTION public.match_conversation_messages(vector, uuid, uuid[], int, float) TO authenticated, service_role;