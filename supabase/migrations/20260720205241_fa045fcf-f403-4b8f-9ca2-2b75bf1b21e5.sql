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
    ORDER BY failed_at ASC
    LIMIT _limit
  LOOP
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