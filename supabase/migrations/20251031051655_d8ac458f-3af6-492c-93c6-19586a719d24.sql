-- Create function to search knowledge base chunks by similarity
CREATE OR REPLACE FUNCTION public.search_kb_chunks(
  query_embedding vector(1536),
  kb_id_param uuid,
  match_count integer DEFAULT 5
)
RETURNS TABLE (
  id uuid,
  content text,
  chunk_index integer,
  metadata jsonb,
  document_id uuid,
  similarity double precision
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT
    kbc.id,
    kbc.content,
    kbc.chunk_index,
    kbc.metadata,
    kbc.document_id,
    1 - (kbc.embedding <=> query_embedding) as similarity
  FROM public.knowledge_base_chunks kbc
  WHERE kbc.kb_id = kb_id_param
    AND kbc.embedding IS NOT NULL
  ORDER BY kbc.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;