CREATE OR REPLACE FUNCTION public.fsaos_purge_batch(p_limit int DEFAULT 20000)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pgmq
AS $$
DECLARE
  moved bigint;
BEGIN
  WITH pick AS (
    SELECT msg_id
    FROM pgmq.q_fsaos_ingest
    WHERE message->'payload'->>'source_table' NOT IN ('auth.users','public.profiles')
    ORDER BY msg_id
    LIMIT p_limit
  ),
  del AS (
    DELETE FROM pgmq.q_fsaos_ingest q
    USING pick
    WHERE q.msg_id = pick.msg_id
    RETURNING q.msg_id, q.read_ct, q.enqueued_at, q.vt, q.message
  ),
  ins AS (
    INSERT INTO pgmq.a_fsaos_ingest (msg_id, read_ct, enqueued_at, archived_at, vt, message)
    SELECT msg_id, read_ct, enqueued_at, now(), vt, message FROM del
    RETURNING 1
  )
  SELECT count(*) INTO moved FROM ins;
  RETURN moved;
END $$;