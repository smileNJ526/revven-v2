-- Installed extensions
-- pg_cron v1.6.4 (schema: pg_catalog)
CREATE EXTENSION IF NOT EXISTS "pg_cron" WITH SCHEMA pg_catalog;
-- pg_net v0.19.5 (schema: public)
CREATE EXTENSION IF NOT EXISTS "pg_net" WITH SCHEMA public;
-- pg_stat_statements v1.11 (schema: extensions)
CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA extensions;
-- pgcrypto v1.3 (schema: extensions)
CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA extensions;
-- plpgsql v1.0 (schema: pg_catalog)
CREATE EXTENSION IF NOT EXISTS "plpgsql" WITH SCHEMA pg_catalog;
-- supabase_vault v0.3.1 (schema: vault)
CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA vault;
-- uuid-ossp v1.1 (schema: extensions)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA extensions;
-- vector v0.8.0 (schema: public)
CREATE EXTENSION IF NOT EXISTS "vector" WITH SCHEMA public;

-- pg_cron jobs
-- pg_cron schema present but not readable from this role
