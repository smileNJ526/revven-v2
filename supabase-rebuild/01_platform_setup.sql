-- 01  Extensions, queue and vault secret
-- Revven Supabase rebuild. Generated 2026-10-24 by replaying all 344 files in
-- supabase/migrations (plus the fixes listed in README) and dumping the result.
-- Run first, in the SQL editor of a NEW Supabase project.
-- Replace <FSAOS_APP_SECRET> with the shared secret issued by the FSAOS team.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA public;      -- knowledge-base embeddings
CREATE EXTENSION IF NOT EXISTS pg_cron;                        -- scheduled jobs (03)
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;  -- outbound HTTP to FSAOS
CREATE EXTENSION IF NOT EXISTS pgmq;                           -- FSAOS ingest queue

-- Queue used by the FSAOS ingest pipeline (tables pgmq.q_fsaos_ingest / pgmq.a_fsaos_ingest).
SELECT pgmq.create('fsaos_ingest');

-- Secret read by the FSAOS functions via vault.decrypted_secrets (name = 'fsaos_app_secret').
SELECT vault.create_secret('<FSAOS_APP_SECRET>', 'fsaos_app_secret', 'Shared secret for FSAOS gateway webhooks');
