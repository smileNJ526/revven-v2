-- Fix search_memory function to set search_path
CREATE OR REPLACE FUNCTION public.search_memory(
  query_embedding vector(1536),
  user_id_param uuid,
  match_count integer DEFAULT 3
)
RETURNS TABLE (
  id uuid,
  summary text,
  conversation_context text,
  similarity float
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT
    cm.id,
    cm.summary,
    cm.conversation_context,
    1 - (cm.embedding <=> query_embedding) as similarity
  FROM public.chat_memory cm
  WHERE cm.user_id = user_id_param
    AND cm.embedding IS NOT NULL
  ORDER BY cm.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;