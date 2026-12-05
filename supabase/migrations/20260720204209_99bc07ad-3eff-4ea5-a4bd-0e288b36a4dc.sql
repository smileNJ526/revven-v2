-- Purge unrecoverable null-payload DLQ rows, then run a throttled replay helper.
DELETE FROM public.fsaos_ingest_dlq WHERE payload IS NULL;

CREATE OR REPLACE FUNCTION public.fsaos_replay_dlq_batch(_limit int DEFAULT 100)
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pgmq
AS $$
DECLARE
  _moved int := 0;
  _row record;
  _payload jsonb;
BEGIN
  FOR _row IN
    SELECT id, payload
    FROM public.fsaos_ingest_dlq
    WHERE payload IS NOT NULL
    ORDER BY created_at ASC
    LIMIT _limit
  LOOP
    -- Unwrap double-wrapped payloads: { "message": { ... real ... } }
    _payload := _row.payload;
    IF _payload ? 'message' AND jsonb_typeof(_payload->'message') = 'object' THEN
      _payload := _payload->'message';
    END IF;

    PERFORM pgmq.send('fsaos_ingest', _payload);
    DELETE FROM public.fsaos_ingest_dlq WHERE id = _row.id;
    _moved := _moved + 1;
  END LOOP;

  RETURN _moved;
END;
$$;

REVOKE ALL ON FUNCTION public.fsaos_replay_dlq_batch(int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fsaos_replay_dlq_batch(int) TO service_role;