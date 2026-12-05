UPDATE public.fsaos_ingest_config
SET value = 'https://fsaos-mcp-gw-rust.fly.dev/webhooks/w/d84701f3-7577-4bd2-a773-0b311890cb73'
WHERE key = 'gateway_url';

DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT payload FROM public.fsaos_ingest_dlq LOOP
    PERFORM pgmq.send('fsaos_ingest', r.payload);
  END LOOP;
  DELETE FROM public.fsaos_ingest_dlq;
END $$;

SELECT public.fsaos_ingest_sweep();