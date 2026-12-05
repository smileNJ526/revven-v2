
-- 1. URL map table
CREATE TABLE IF NOT EXISTS public.fsaos_url_map (
  table_name text PRIMARY KEY,
  url_template text NOT NULL,
  id_column text NOT NULL DEFAULT 'id',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.fsaos_url_map TO authenticated;
GRANT ALL ON public.fsaos_url_map TO service_role;

ALTER TABLE public.fsaos_url_map ENABLE ROW LEVEL SECURITY;

CREATE POLICY "fsaos_url_map readable by authenticated"
  ON public.fsaos_url_map FOR SELECT TO authenticated USING (true);

-- 2. Seed mappings (path-only /v2 routes)
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column) VALUES
  ('prompts',                       '/v2/my-prompts?prompt={id}',              'id'),
  ('top_prompts',                   '/v2/top-prompts?prompt={id}',             'id'),
  ('prompt_comments',               '/v2/my-prompts?prompt={id}',              'prompt_id'),
  ('prompt_ratings',                '/v2/my-prompts?prompt={id}',              'prompt_id'),
  ('conversations',                 '/v2/chat/{id}',                           'id'),
  ('messages',                      '/v2/chat/{id}',                           'conversation_id'),
  ('chat_memory',                   '/v2/chat/{id}',                           'conversation_id'),
  ('remembered_messages',           '/v2/chat/{id}',                           'conversation_id'),
  ('tool_conversations',            '/v2/tool/{id}',                           'id'),
  ('tool_messages',                 '/v2/tool/{id}',                           'conversation_id'),
  ('tools',                         '/v2/tools/{id}',                          'id'),
  ('brand_voices',                  '/v2/brand-voice-creator/{id}',            'id'),
  ('brand_voice_responses',         '/v2/brand-voice-creator/{id}',            'brand_voice_id'),
  ('knowledge_bases',               '/v2/knowledge-base/{id}',                 'id'),
  ('knowledge_base_documents',      '/v2/knowledge-base/{id}',                 'knowledge_base_id'),
  ('knowledge_base_chunks',         '/v2/knowledge-base/{id}',                 'knowledge_base_id'),
  ('user_images',                   '/v2/creator?image={id}',                  'id'),
  ('user_videos',                   '/v2/creator?video={id}',                  'id'),
  ('music_tracks',                  '/v2/music-studio?track={id}',             'id'),
  ('trained_loras',                 '/v2/clone-me?lora={id}',                  'id'),
  ('image_packs',                   '/v2/image-packs/{id}',                    'id'),
  ('pack_items',                    '/v2/image-packs/{id}',                    'pack_id'),
  ('ebook_projects',                '/v2/ebook-generator/{id}',                'id'),
  ('newsletter_projects',           '/v2/newsletter-generator/{id}',           'id'),
  ('email_projects',                '/v2/email-generator/{id}',                'id'),
  ('email_sequences',               '/v2/email-generator/{id}',                'email_project_id'),
  ('sequence_emails',               '/v2/email-generator/{id}',                'sequence_id'),
  ('campaigns',                     '/v2/campaigns/{id}',                      'id'),
  ('campaign_emails',               '/v2/campaigns/{id}',                      'campaign_id'),
  ('my_emails',                     '/v2/my-emails?email={id}',                'id'),
  ('landing_page_projects',         '/v2/landing-page/{id}',                   'id'),
  ('funnel_blueprint_projects',     '/v2/funnel-blueprint/{id}',               'id'),
  ('funnel_blueprint_sections',     '/v2/funnel-blueprint/{id}',               'project_id'),
  ('lead_magnet_projects',          '/v2/lead-magnet/{id}',                    'id'),
  ('vsl_projects',                  '/v2/vsl/{id}',                            'id'),
  ('youtube_script_projects',       '/v2/youtube-script/{id}',                 'id'),
  ('coloring_book_projects',        '/v2/coloring-book/{id}',                  'id'),
  ('persona_projects',              '/v2/personas/{id}',                       'id'),
  ('content_calendar_projects',     '/v2/content-calendar/{id}',               'id'),
  ('content_calendars',             '/v2/content-calendar/{id}',               'project_id'),
  ('scraper_projects',              '/v2/web-scraper/{id}',                    'id'),
  ('competitors',                   '/v2/competitor-intelligence/{id}',        'id'),
  ('competitor_emails',             '/v2/competitor-intelligence/{id}',        'competitor_id'),
  ('competitor_funnel_pages',       '/v2/competitor-intelligence/{id}',        'competitor_id'),
  ('gamma_generations',             '/v2/presentation-pal/{id}',               'id'),
  ('forum_threads',                 '/v2/community/thread/{id}',               'id'),
  ('forum_replies',                 '/v2/community/thread/{id}',               'thread_id'),
  ('community_posts',               '/v2/community/post/{id}',                 'id'),
  ('post_comments',                 '/v2/community/post/{id}',                 'post_id'),
  ('suggestions',                   '/v2/suggestions/{id}',                    'id'),
  ('suggestion_comments',           '/v2/suggestions/{id}',                    'suggestion_id'),
  ('hire_postings',                 '/v2/hire/{id}',                           'id'),
  ('notifications',                 '/v2/notifications?n={id}',                'id'),
  ('direct_messages',               '/v2/messages/{id}',                       'conversation_id'),
  ('dm_conversations',              '/v2/messages/{id}',                       'id'),
  ('profiles',                      '/v2/members/{id}',                        'id'),
  ('users',                         '/v2/members/{id}',                        'id')
ON CONFLICT (table_name) DO UPDATE
  SET url_template = EXCLUDED.url_template,
      id_column    = EXCLUDED.id_column,
      is_active    = true,
      updated_at   = now();

-- 3. Helper function
CREATE OR REPLACE FUNCTION public.fsaos_build_url(p_table text, p_rec jsonb)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_template text; v_idcol text; v_idval text;
BEGIN
  IF p_rec IS NULL THEN RETURN NULL; END IF;
  SELECT url_template, id_column INTO v_template, v_idcol
    FROM public.fsaos_url_map
   WHERE table_name = p_table AND is_active = true;
  IF v_template IS NULL THEN RETURN NULL; END IF;
  v_idval := p_rec ->> v_idcol;
  IF v_idval IS NULL THEN RETURN NULL; END IF;
  RETURN replace(v_template, '{id}', v_idval);
END $$;

GRANT EXECUTE ON FUNCTION public.fsaos_build_url(text, jsonb) TO authenticated, service_role;

-- 4. Patched trigger — injects record.url and old_record.url
CREATE OR REPLACE FUNCTION public.fsaos_row_signal()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_rec jsonb; v_old jsonb; v_user_id text;
  v_payload jsonb; v_req_id bigint;
  v_url text; v_secret text;
  v_map_key text; v_deep_url text; v_old_deep_url text;
BEGIN
  IF TG_TABLE_SCHEMA = 'auth' AND TG_TABLE_NAME = 'users' THEN
    v_rec := jsonb_build_object(
      'id',                 to_jsonb(NEW)->>'id',
      'email',              to_jsonb(NEW)->>'email',
      'created_at',         to_jsonb(NEW)->>'created_at',
      'updated_at',         to_jsonb(NEW)->>'updated_at',
      'last_sign_in_at',    to_jsonb(NEW)->>'last_sign_in_at',
      'full_name',          to_jsonb(NEW)->'raw_user_meta_data'->>'full_name'
    );
    IF TG_OP = 'UPDATE' THEN
      v_old := jsonb_build_object(
        'id',              to_jsonb(OLD)->>'id',
        'email',           to_jsonb(OLD)->>'email',
        'created_at',      to_jsonb(OLD)->>'created_at',
        'updated_at',      to_jsonb(OLD)->>'updated_at',
        'last_sign_in_at', to_jsonb(OLD)->>'last_sign_in_at',
        'full_name',       to_jsonb(OLD)->'raw_user_meta_data'->>'full_name'
      );
    ELSE
      v_old := NULL;
    END IF;
    v_user_id := v_rec->>'id';
    v_map_key := 'users';
  ELSE
    v_rec := to_jsonb(COALESCE(NEW, OLD)) - 'embedding' - 'embedding_model';
    v_old := CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(OLD) - 'embedding' - 'embedding_model' ELSE NULL END;
    v_user_id := CASE WHEN v_rec ? 'user_id' THEN v_rec->>'user_id' ELSE NULL END;
    v_map_key := TG_TABLE_NAME;
  END IF;

  -- Inject deep-link URL
  v_deep_url := public.fsaos_build_url(v_map_key, v_rec);
  IF v_deep_url IS NOT NULL AND v_rec IS NOT NULL THEN
    v_rec := v_rec || jsonb_build_object('url', v_deep_url);
  END IF;
  IF v_old IS NOT NULL THEN
    v_old_deep_url := public.fsaos_build_url(v_map_key, v_old);
    IF v_old_deep_url IS NOT NULL THEN
      v_old := v_old || jsonb_build_object('url', v_old_deep_url);
    END IF;
  END IF;

  v_payload := jsonb_build_object(
    'source',       'revven-classic',
    'source_table', TG_TABLE_NAME,
    'verb',         lower(TG_OP),
    'user_id',      v_user_id,
    'record',       CASE WHEN TG_OP = 'DELETE' THEN NULL ELSE v_rec END,
    'old_record',   CASE WHEN TG_OP = 'DELETE' THEN jsonb_build_object('id', v_rec->>'id', 'url', v_deep_url)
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
                                  'Authorization', 'Bearer ' || v_secret),
    timeout_milliseconds := 15000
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
END $function$;

-- 5. Patched backfill enqueuer
CREATE OR REPLACE FUNCTION public.fsaos_enqueue_row(p_table text, p_user_id uuid, p_record jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_payload jsonb; v_rec jsonb; v_url text;
BEGIN
  v_rec := p_record - 'embedding' - 'embedding_model';
  v_url := public.fsaos_build_url(p_table, v_rec);
  IF v_url IS NOT NULL THEN
    v_rec := v_rec || jsonb_build_object('url', v_url);
  END IF;

  v_payload := jsonb_build_object(
    'source','revven-classic',
    'source_table', p_table,
    'verb','insert',
    'user_id', p_user_id::text,
    'record', v_rec,
    'old_record', NULL,
    'emitted_at', clock_timestamp()
  );
  PERFORM pgmq.send('fsaos_ingest', jsonb_build_object(
    'payload', v_payload, 'request_id', NULL, 'attempts', 0, 'sent_at', now()
  ));
END $function$;
