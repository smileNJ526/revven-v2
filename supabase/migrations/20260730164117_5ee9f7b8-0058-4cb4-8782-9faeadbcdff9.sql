CREATE OR REPLACE FUNCTION public.fsaos_dlq_replay_one_user(p_uid uuid, p_limit integer DEFAULT 200)
RETURNS TABLE(replayed bigint, remaining bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_replayed BIGINT := 0;
  r RECORD;
BEGIN
  FOR r IN
    SELECT d.id, d.payload
    FROM public.fsaos_ingest_dlq d
    WHERE d.payload::text LIKE '%' || p_uid::text || '%'
    ORDER BY d.id
    LIMIT p_limit
  LOOP
    IF public.fsaos_dlq_resolve_uid(r.payload) = p_uid THEN
      PERFORM pgmq.send('fsaos_ingest',
        jsonb_build_object('payload', r.payload, 'attempts', 0));
      v_replayed := v_replayed + 1;
    END IF;
    DELETE FROM public.fsaos_ingest_dlq WHERE id = r.id;
  END LOOP;

  RETURN QUERY
  SELECT v_replayed,
         (SELECT count(*) FROM public.fsaos_ingest_dlq d
          WHERE d.payload::text LIKE '%' || p_uid::text || '%');
END;
$function$;

REVOKE ALL ON FUNCTION public.fsaos_dlq_replay_one_user(uuid, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fsaos_dlq_replay_one_user(uuid, integer) TO service_role;