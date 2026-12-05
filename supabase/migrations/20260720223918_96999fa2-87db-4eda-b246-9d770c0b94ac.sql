CREATE OR REPLACE FUNCTION public.fsaos_queue_depth()
RETURNS TABLE(queue_length bigint, total_messages bigint)
LANGUAGE sql SECURITY DEFINER SET search_path = public, pgmq
AS $$
  SELECT queue_length, total_messages FROM pgmq.metrics('fsaos_ingest');
$$;
GRANT EXECUTE ON FUNCTION public.fsaos_queue_depth() TO service_role, authenticated;