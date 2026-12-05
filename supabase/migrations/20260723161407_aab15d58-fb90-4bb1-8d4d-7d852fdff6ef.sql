
-- Backfill infrastructure: audit table + fsaos_backfill_user helper (queue-only)
CREATE TABLE IF NOT EXISTS public.fsaos_backfill_run (
  id          bigserial PRIMARY KEY,
  user_id     uuid NOT NULL,
  started_at  timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  duration_ms bigint,
  layer_counts jsonb NOT NULL DEFAULT '{}'::jsonb,
  total_rows  bigint NOT NULL DEFAULT 0,
  status      text NOT NULL DEFAULT 'running',
  notes       text
);
GRANT SELECT ON public.fsaos_backfill_run TO authenticated;
GRANT ALL ON public.fsaos_backfill_run TO service_role;
ALTER TABLE public.fsaos_backfill_run ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read backfill runs" ON public.fsaos_backfill_run
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));

-- Helper: enqueue an fsaos payload directly onto pgmq (queue-only, no HTTP)
CREATE OR REPLACE FUNCTION public.fsaos_enqueue_row(p_table text, p_user_id uuid, p_record jsonb)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','pg_temp'
AS $$
DECLARE v_payload jsonb;
BEGIN
  v_payload := jsonb_build_object(
    'source','revven-classic',
    'source_table', p_table,
    'verb','insert',
    'user_id', p_user_id::text,
    'record', p_record - 'embedding' - 'embedding_model',
    'old_record', NULL,
    'emitted_at', clock_timestamp()
  );
  PERFORM pgmq.send('fsaos_ingest', jsonb_build_object(
    'payload', v_payload, 'request_id', NULL, 'attempts', 0, 'sent_at', now()
  ));
END $$;

-- Main: backfill one user across all layers (excludes knowledge_base_chunks)
CREATE OR REPLACE FUNCTION public.fsaos_backfill_user(p_uid uuid)
RETURNS TABLE(kind text, sent bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','pg_temp'
AS $$
DECLARE
  v_run_id bigint;
  v_started timestamptz := clock_timestamp();
  v_total bigint := 0;
  v_counts jsonb := '{}'::jsonb;
  v_c bigint;
  v_l1 text[] := ARRAY[
    'profiles','user_roles','brand_voices','campaigns','chat_memory',
    'coloring_book_projects','competitors','content_calendar_projects',
    'content_calendars','conversations','custom_categories','ebook_projects',
    'email_projects','email_sequences','funnel_blueprint_projects',
    'gamma_generations','image_packs','improvement_tracking','knowledge_bases',
    'landing_page_projects','lead_magnet_projects','music_tracks','my_emails',
    'newsletter_projects','persona_projects','remembered_messages',
    'scraper_projects','tool_conversations','trained_loras','user_gamma_plans',
    'user_goals','user_images','user_subscriptions','user_video_plans',
    'user_videos','vsl_projects','youtube_script_projects'
  ];
  -- L2: (child_table, fk_col, parent_table)
  v_l2 text[][] := ARRAY[
    ['brand_voice_responses','brand_voice_id','brand_voices'],
    ['campaign_emails','campaign_id','campaigns'],
    ['messages','conversation_id','conversations'],
    ['tool_messages','conversation_id','tool_conversations'],
    ['competitor_emails','competitor_id','competitors'],
    ['competitor_funnel_pages','competitor_id','competitors'],
    ['competitor_optin_page_analysis','competitor_id','competitors'],
    ['offers','competitor_id','competitors'],
    ['funnel_blueprint_sections','project_id','funnel_blueprint_projects'],
    ['knowledge_base_documents','kb_id','knowledge_bases'],
    ['pack_items','pack_id','image_packs'],
    ['sequence_emails','sequence_id','email_sequences']
  ];
  -- L3: (child_table, fk_col, parent_table, parent_fk_to_parent, grandparent_table)
  v_l3 text[][] := ARRAY[
    ['competitor_email_analysis','email_id','competitor_emails','competitor_id','competitors'],
    ['my_email_analysis','my_email_id','my_emails','user_id','__user__'],
    ['email_comparisons','my_email_id','my_emails','user_id','__user__'],
    ['landing_page_analysis','email_id','my_emails','user_id','__user__'],
    ['offer_emails','offer_id','offers','competitor_id','competitors']
  ];
  t text; fk text; parent text; parent_fk text; gp text;
  i int;
BEGIN
  INSERT INTO public.fsaos_backfill_run(user_id) VALUES (p_uid) RETURNING id INTO v_run_id;

  -- L1
  FOR i IN 1 .. array_length(v_l1,1) LOOP
    t := v_l1[i];
    IF t = 'profiles' THEN
      EXECUTE format(
        $q$ WITH x AS (SELECT to_jsonb(r) AS row FROM public.profiles r WHERE r.id = $1)
            SELECT count(public.fsaos_enqueue_row(%L, $1, x.row)) FROM x $q$, t)
        INTO v_c USING p_uid;
    ELSE
      EXECUTE format(
        $q$ WITH x AS (SELECT to_jsonb(r) AS row FROM public.%I r WHERE r.user_id = $1)
            SELECT count(public.fsaos_enqueue_row(%L, $1, x.row)) FROM x $q$, t, t)
        INTO v_c USING p_uid;
    END IF;
    v_counts := v_counts || jsonb_build_object(t, v_c);
    v_total := v_total + v_c;
  END LOOP;

  -- L2
  FOR i IN 1 .. array_length(v_l2,1) LOOP
    t := v_l2[i][1]; fk := v_l2[i][2]; parent := v_l2[i][3];
    EXECUTE format(
      $q$ WITH x AS (
            SELECT to_jsonb(c) AS row
            FROM public.%I c
            JOIN public.%I p ON c.%I = p.id
            WHERE p.user_id = $1)
          SELECT count(public.fsaos_enqueue_row(%L, $1, x.row)) FROM x $q$,
      t, parent, fk, t)
      INTO v_c USING p_uid;
    v_counts := v_counts || jsonb_build_object(t, v_c);
    v_total := v_total + v_c;
  END LOOP;

  -- L3
  FOR i IN 1 .. array_length(v_l3,1) LOOP
    t := v_l3[i][1]; fk := v_l3[i][2]; parent := v_l3[i][3];
    parent_fk := v_l3[i][4]; gp := v_l3[i][5];
    IF gp = '__user__' THEN
      EXECUTE format(
        $q$ WITH x AS (
              SELECT to_jsonb(c) AS row FROM public.%I c
              JOIN public.%I p ON c.%I = p.id
              WHERE p.user_id = $1)
            SELECT count(public.fsaos_enqueue_row(%L, $1, x.row)) FROM x $q$,
        t, parent, fk, t)
        INTO v_c USING p_uid;
    ELSE
      EXECUTE format(
        $q$ WITH x AS (
              SELECT to_jsonb(c) AS row FROM public.%I c
              JOIN public.%I p  ON c.%I = p.id
              JOIN public.%I gp ON p.%I = gp.id
              WHERE gp.user_id = $1)
            SELECT count(public.fsaos_enqueue_row(%L, $1, x.row)) FROM x $q$,
        t, parent, fk, gp, parent_fk, t)
        INTO v_c USING p_uid;
    END IF;
    v_counts := v_counts || jsonb_build_object(t, v_c);
    v_total := v_total + v_c;
  END LOOP;

  UPDATE public.fsaos_backfill_run
     SET finished_at = clock_timestamp(),
         duration_ms = (EXTRACT(EPOCH FROM (clock_timestamp() - v_started))*1000)::bigint,
         layer_counts = v_counts,
         total_rows = v_total,
         status = 'done'
   WHERE id = v_run_id;

  RETURN QUERY SELECT k, (v_counts->>k)::bigint FROM jsonb_object_keys(v_counts) k;
END $$;
