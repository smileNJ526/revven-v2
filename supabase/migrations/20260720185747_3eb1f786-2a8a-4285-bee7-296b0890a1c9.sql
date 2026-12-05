-- ============================================================================
-- REVVEN → FSAOS INGEST TRIGGER PACKAGE  v4 FINAL (2026-07-20)
-- ============================================================================

-- SECTION 0 — PREFLIGHT
DO $pre$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname='pg_net') THEN
    RAISE EXCEPTION 'PREFLIGHT: pg_net extension not enabled. Dashboard → Database → Extensions → enable pg_net, then re-run.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname='pgmq') THEN
    RAISE EXCEPTION 'PREFLIGHT: pgmq extension not enabled. Dashboard → Database → Extensions → enable pgmq, then re-run.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname='pg_cron') THEN
    RAISE EXCEPTION 'PREFLIGHT: pg_cron extension not enabled. Dashboard → Database → Extensions → enable pg_cron, then re-run.';
  END IF;
  IF to_regclass('net._http_response') IS NULL THEN
    RAISE EXCEPTION 'PREFLIGHT: net._http_response not found — pg_net internal surface changed on this instance; sweep confirm-read needs review before install.';
  END IF;
END $pre$;

-- SECTION 1 — CONFIG
CREATE TABLE IF NOT EXISTS public.fsaos_ingest_config (
  key text PRIMARY KEY,
  value text NOT NULL
);

INSERT INTO public.fsaos_ingest_config (key, value) VALUES
  ('gateway_url', 'https://fsaos-mcp-gw-rust.fly.dev/webhook/REPLACE_WITH_WEBHOOK_PATH'),
  ('include_hot_tables', 'yes'),
  ('max_attempts', '5'),
  ('confirm_grace_seconds','15')
ON CONFLICT (key) DO NOTHING;

-- SECTION 2 — QUEUE + DEAD-LETTER
SELECT pgmq.create('fsaos_ingest');

CREATE TABLE IF NOT EXISTS public.fsaos_ingest_dlq (
  id bigserial PRIMARY KEY,
  failed_at timestamptz NOT NULL DEFAULT now(),
  attempts int NOT NULL,
  last_status int,
  payload jsonb NOT NULL
);

ALTER TABLE public.fsaos_ingest_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fsaos_ingest_dlq    ENABLE ROW LEVEL SECURITY;

-- SECTION 3 — TRIGGER FUNCTION
CREATE OR REPLACE FUNCTION public.fsaos_row_signal() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
DECLARE
  v_rec jsonb; v_old jsonb; v_user_id text;
  v_payload jsonb; v_req_id bigint;
  v_url text; v_secret text;
BEGIN
  v_rec := to_jsonb(COALESCE(NEW, OLD)) - 'embedding' - 'embedding_model';
  v_old := CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(OLD) - 'embedding' - 'embedding_model' ELSE NULL END;

  v_user_id := CASE
    WHEN TG_TABLE_SCHEMA = 'auth' AND TG_TABLE_NAME = 'users' THEN v_rec->>'id'
    WHEN v_rec ? 'user_id' THEN v_rec->>'user_id'
    ELSE NULL
  END;

  v_payload := jsonb_build_object(
    'source',       'revven-classic',
    'source_table', TG_TABLE_NAME,
    'verb',         lower(TG_OP),
    'user_id',      v_user_id,
    'record',       CASE WHEN TG_OP = 'DELETE' THEN NULL ELSE v_rec END,
    'old_record',   CASE WHEN TG_OP = 'DELETE' THEN jsonb_build_object('id', v_rec->>'id')
                         ELSE v_old END,
    'emitted_at',   clock_timestamp()
  );

  SELECT value INTO v_url FROM public.fsaos_ingest_config WHERE key='gateway_url';
  SELECT decrypted_secret INTO v_secret FROM vault.decrypted_secrets WHERE name='fsaos_app_secret';

  IF v_url LIKE '%REPLACE_%' OR v_secret IS NULL THEN
    PERFORM pgmq.send('fsaos_ingest', jsonb_build_object(
      'payload', v_payload, 'request_id', NULL, 'attempts', 0, 'sent_at', now()));
    RETURN COALESCE(NEW, OLD);
  END IF;

  v_req_id := net.http_post(
    url     := v_url,
    body    := v_payload,
    headers := jsonb_build_object('Content-Type','application/json',
                                  'x-fsaos-app-secret', v_secret)
  );

  PERFORM pgmq.send('fsaos_ingest', jsonb_build_object(
    'payload', v_payload, 'request_id', v_req_id,
    'attempts', 1, 'sent_at', now()
  ));

  RETURN COALESCE(NEW, OLD);
EXCEPTION WHEN OTHERS THEN
  BEGIN
    PERFORM pgmq.send('fsaos_ingest', jsonb_build_object(
      'payload', v_payload, 'request_id', NULL, 'attempts', 0, 'sent_at', now()));
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'fsaos_row_signal: event on % DROPPED (send and enqueue both failed: %)', TG_TABLE_NAME, SQLERRM;
  END;
  RETURN COALESCE(NEW, OLD);
END $fn$;

-- SECTION 4 — ATTACH BLOCK
DO $attach$
DECLARE
  t text;
  v_tables text[] := ARRAY[
    'brand_voices','campaigns','coloring_book_projects','competitors',
    'content_calendar_projects','content_calendars','custom_categories',
    'ebook_projects','email_projects','email_sequences','funnel_blueprint_projects',
    'gamma_generations','image_packs','improvement_tracking','knowledge_bases',
    'landing_page_projects','lead_magnet_projects','music_tracks','my_emails',
    'newsletter_projects','offers','persona_projects',
    'scraper_projects','trained_loras','user_goals','user_images',
    'user_videos','vsl_projects','youtube_script_projects',
    'campaign_emails','sequence_emails','funnel_blueprint_sections','brand_voice_responses',
    'knowledge_base_documents','competitor_emails','competitor_email_analysis','competitor_funnel_pages',
    'competitor_optin_page_analysis','my_email_analysis','email_comparisons',
    'landing_page_analysis','pack_items','offer_emails',
    'profiles',
    'user_subscriptions','user_roles','user_gamma_plans','user_video_plans'
  ];
  v_hot text[] := ARRAY['messages','chat_memory','tool_messages','knowledge_base_chunks','remembered_messages','tool_conversations','conversations'];
BEGIN
  IF (SELECT value FROM public.fsaos_ingest_config WHERE key='include_hot_tables') = 'yes' THEN
    v_tables := v_tables || v_hot;
  END IF;
  FOREACH t IN ARRAY v_tables LOOP
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables
                   WHERE table_schema='public' AND table_name=t) THEN
      RAISE WARNING 'ATTACH SKIPPED — table public.% not found (confirm name with JR)', t;
      CONTINUE;
    END IF;
    EXECUTE format('DROP TRIGGER IF EXISTS fsaos_row_signal_trg ON public.%I', t);
    EXECUTE format(
      'CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR UPDATE OR DELETE ON public.%I
       FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal()', t);
  END LOOP;
END $attach$;

-- R4: auth.users attach attempt
DO $r4$
BEGIN
  EXECUTE 'DROP TRIGGER IF EXISTS fsaos_row_signal_trg ON auth.users';
  EXECUTE 'CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR UPDATE OR DELETE ON auth.users
           FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal()';
  INSERT INTO public.fsaos_ingest_config (key, value)
  VALUES ('r4_auth_users_result', 'attached')
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
EXCEPTION WHEN OTHERS THEN
  INSERT INTO public.fsaos_ingest_config (key, value)
  VALUES ('r4_auth_users_result', 'refused: ' || SQLERRM || ' — fallback active: profiles carries lifecycle')
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
END $r4$;

-- SECTION 5 — SWEEP
CREATE OR REPLACE FUNCTION public.fsaos_ingest_sweep() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
DECLARE
  m record; v_status int; v_max int; v_grace int;
  v_url text; v_secret text; v_new_req bigint; v_attempts int;
BEGIN
  IF NOT pg_try_advisory_xact_lock(hashtext('fsaos_ingest_sweep')) THEN
    RETURN;
  END IF;

  SELECT value::int INTO v_max   FROM public.fsaos_ingest_config WHERE key='max_attempts';
  SELECT value::int INTO v_grace FROM public.fsaos_ingest_config WHERE key='confirm_grace_seconds';
  SELECT value INTO v_url FROM public.fsaos_ingest_config WHERE key='gateway_url';
  SELECT decrypted_secret INTO v_secret FROM vault.decrypted_secrets WHERE name='fsaos_app_secret';

  IF v_url LIKE '%REPLACE_%' OR v_secret IS NULL THEN
    RETURN;
  END IF;

  FOR m IN SELECT * FROM pgmq.read('fsaos_ingest', 30, 500) LOOP
    v_status := NULL;
    IF (m.message->>'request_id') IS NOT NULL THEN
      SELECT status_code INTO v_status FROM net._http_response
       WHERE id = (m.message->>'request_id')::bigint;
    END IF;

    IF v_status BETWEEN 200 AND 299 THEN
      PERFORM pgmq.archive('fsaos_ingest', m.msg_id);

    ELSIF v_status IS NULL
          AND (m.message->>'sent_at')::timestamptz > now() - make_interval(secs => v_grace) THEN
      NULL;

    ELSE
      v_attempts := COALESCE((m.message->>'attempts')::int, 0);
      IF v_attempts >= v_max THEN
        INSERT INTO public.fsaos_ingest_dlq (attempts, last_status, payload)
        VALUES (v_attempts, v_status, m.message->'payload');
        PERFORM pgmq.archive('fsaos_ingest', m.msg_id);
      ELSE
        v_new_req := net.http_post(
          url := v_url, body := m.message->'payload',
          headers := jsonb_build_object('Content-Type','application/json',
                                        'x-fsaos-app-secret', v_secret));
        PERFORM pgmq.send('fsaos_ingest', jsonb_build_object(
          'payload', m.message->'payload', 'request_id', v_new_req,
          'attempts', v_attempts + 1, 'sent_at', now()));
        PERFORM pgmq.archive('fsaos_ingest', m.msg_id);
      END IF;
    END IF;
  END LOOP;
END $fn$;

SELECT cron.unschedule('fsaos-ingest-sweep')
 WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname='fsaos-ingest-sweep');
DO $sched$
BEGIN
  PERFORM cron.schedule('fsaos-ingest-sweep', '10 seconds', 'SELECT public.fsaos_ingest_sweep()');
EXCEPTION WHEN OTHERS THEN
  PERFORM cron.schedule('fsaos-ingest-sweep', '* * * * *', 'SELECT public.fsaos_ingest_sweep()');
  INSERT INTO public.fsaos_ingest_config (key, value)
  VALUES ('sweep_cadence_fallback', '1 minute (pg_cron lacks seconds syntax)')
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
END $sched$;

-- SECTION 6 — DRIFT PROBE
CREATE OR REPLACE FUNCTION public.fsaos_drift_probe() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
DECLARE v_url text; v_secret text; v_unattached text[];
BEGIN
  SELECT value INTO v_url FROM public.fsaos_ingest_config WHERE key='gateway_url';
  SELECT decrypted_secret INTO v_secret FROM vault.decrypted_secrets WHERE name='fsaos_app_secret';
  IF v_url LIKE '%REPLACE_%' OR v_secret IS NULL THEN RETURN; END IF;
  SELECT array_agg(t.table_name) INTO v_unattached
  FROM information_schema.tables t
  WHERE t.table_schema='public' AND t.table_type='BASE TABLE'
    AND t.table_name NOT IN ('fsaos_ingest_config','fsaos_ingest_dlq')
    AND t.table_name NOT LIKE 'pgmq%'
    AND NOT EXISTS (SELECT 1 FROM pg_trigger tr JOIN pg_class c ON c.oid=tr.tgrelid
                    WHERE c.relname=t.table_name AND tr.tgname='fsaos_row_signal_trg');
  IF v_unattached IS NOT NULL THEN
    PERFORM net.http_post(url := v_url,
      body := jsonb_build_object('source','revven-classic','signal','drift_probe',
                                 'unattached_tables', v_unattached, 'emitted_at', now()),
      headers := jsonb_build_object('Content-Type','application/json',
                                    'x-fsaos-app-secret', v_secret));
  END IF;
END $fn$;

SELECT cron.unschedule('fsaos-drift-probe')
 WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname='fsaos-drift-probe');
SELECT cron.schedule('fsaos-drift-probe', '0 6 * * *', 'SELECT public.fsaos_drift_probe()');

-- SECTION 8 — VERIFICATION
INSERT INTO public.fsaos_ingest_config (key, value)
SELECT 'install_status', jsonb_build_object(
  'installed_at', now(),
  'attached_triggers', (SELECT count(*) FROM pg_trigger WHERE tgname='fsaos_row_signal_trg' AND NOT tgisinternal),
  'sweep_scheduled', EXISTS (SELECT 1 FROM cron.job WHERE jobname='fsaos-ingest-sweep'),
  'probe_scheduled', EXISTS (SELECT 1 FROM cron.job WHERE jobname='fsaos-drift-probe'),
  'config_pending', (SELECT string_agg(key, ', ') FROM public.fsaos_ingest_config WHERE value LIKE 'REPLACE_%'),
  'vault_secret_set', EXISTS (SELECT 1 FROM vault.secrets WHERE name='fsaos_app_secret')
)::text
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;