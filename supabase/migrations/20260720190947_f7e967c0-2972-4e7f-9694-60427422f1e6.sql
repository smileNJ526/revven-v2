UPDATE public.fsaos_ingest_config
SET value = jsonb_set(value::jsonb, '{vault_secret_set}', 'true'::jsonb)::text
WHERE key = 'install_status';

SELECT public.fsaos_ingest_sweep();