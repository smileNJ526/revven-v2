
ALTER TABLE public.fsaos_backfill_run
  ADD COLUMN IF NOT EXISTS attribution_summary jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE OR REPLACE FUNCTION public.fsaos_backfill_user(p_uid uuid)
RETURNS TABLE(kind text, sent bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public','pg_temp'
AS $function$
DECLARE
  v_run_id bigint;
  v_started timestamptz := clock_timestamp();
  v_total bigint := 0;
  v_counts jsonb := '{}'::jsonb;
  v_attr   jsonb := '{}'::jsonb;
  v_c bigint; v_match bigint; v_mism bigint; v_fk bigint;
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

  -- L1: record's own user_id is authoritative. attributed_uid = p_uid.
  FOR i IN 1 .. array_length(v_l1,1) LOOP
    t := v_l1[i];
    IF t = 'profiles' THEN
      EXECUTE format(
        $q$ WITH x AS (SELECT r.id AS emitted_uid, to_jsonb(r) AS row FROM public.profiles r WHERE r.id = $1)
            SELECT count(public.fsaos_enqueue_row(%L, x.emitted_uid, x.row)),
                   count(*) FILTER (WHERE x.emitted_uid = $1),
                   count(*) FILTER (WHERE x.emitted_uid <> $1)
              FROM x $q$, t)
        INTO v_c, v_match, v_mism USING p_uid;
      v_fk := 0;
    ELSE
      EXECUTE format(
        $q$ WITH x AS (SELECT r.user_id AS emitted_uid, to_jsonb(r) AS row FROM public.%I r WHERE r.user_id = $1)
            SELECT count(public.fsaos_enqueue_row(%L, x.emitted_uid, x.row)),
                   count(*) FILTER (WHERE x.emitted_uid = $1),
                   count(*) FILTER (WHERE x.emitted_uid IS DISTINCT FROM $1)
              FROM x $q$, t, t)
        INTO v_c, v_match, v_mism USING p_uid;
      v_fk := 0;
    END IF;
    v_counts := v_counts || jsonb_build_object(t, v_c);
    v_attr := v_attr || jsonb_build_object(t, jsonb_build_object(
      'source','self','matches',v_match,'mismatches',v_mism,'fk_attributed',v_fk));
    v_total := v_total + v_c;
  END LOOP;

  -- L2: no user_id on children — attribute via immediate parent (schema demands).
  FOR i IN 1 .. array_length(v_l2,1) LOOP
    t := v_l2[i][1]; fk := v_l2[i][2]; parent := v_l2[i][3];
    EXECUTE format(
      $q$ WITH x AS (
            SELECT p.user_id AS emitted_uid, to_jsonb(c) AS row
            FROM public.%I c
            JOIN public.%I p ON c.%I = p.id
            WHERE p.user_id = $1)
          SELECT count(public.fsaos_enqueue_row(%L, x.emitted_uid, x.row)),
                 count(*) FILTER (WHERE x.emitted_uid = $1),
                 count(*) FILTER (WHERE x.emitted_uid IS DISTINCT FROM $1)
            FROM x $q$, t, parent, fk, t)
      INTO v_c, v_match, v_mism USING p_uid;
    v_counts := v_counts || jsonb_build_object(t, v_c);
    v_attr := v_attr || jsonb_build_object(t, jsonb_build_object(
      'source','fk:'||parent,'matches',v_match,'mismatches',v_mism,'fk_attributed',v_c));
    v_total := v_total + v_c;
  END LOOP;

  -- L3: attribute via grandparent chain (schema demands).
  FOR i IN 1 .. array_length(v_l3,1) LOOP
    t := v_l3[i][1]; fk := v_l3[i][2]; parent := v_l3[i][3];
    parent_fk := v_l3[i][4]; gp := v_l3[i][5];
    IF gp = '__user__' THEN
      EXECUTE format(
        $q$ WITH x AS (
              SELECT p.user_id AS emitted_uid, to_jsonb(c) AS row FROM public.%I c
              JOIN public.%I p ON c.%I = p.id
              WHERE p.user_id = $1)
            SELECT count(public.fsaos_enqueue_row(%L, x.emitted_uid, x.row)),
                   count(*) FILTER (WHERE x.emitted_uid = $1),
                   count(*) FILTER (WHERE x.emitted_uid IS DISTINCT FROM $1)
              FROM x $q$, t, parent, fk, t)
        INTO v_c, v_match, v_mism USING p_uid;
      v_attr := v_attr || jsonb_build_object(t, jsonb_build_object(
        'source','fk:'||parent,'matches',v_match,'mismatches',v_mism,'fk_attributed',v_c));
    ELSE
      EXECUTE format(
        $q$ WITH x AS (
              SELECT gp.user_id AS emitted_uid, to_jsonb(c) AS row FROM public.%I c
              JOIN public.%I p  ON c.%I = p.id
              JOIN public.%I gp ON p.%I = gp.id
              WHERE gp.user_id = $1)
            SELECT count(public.fsaos_enqueue_row(%L, x.emitted_uid, x.row)),
                   count(*) FILTER (WHERE x.emitted_uid = $1),
                   count(*) FILTER (WHERE x.emitted_uid IS DISTINCT FROM $1)
              FROM x $q$, t, parent, fk, gp, parent_fk, t)
        INTO v_c, v_match, v_mism USING p_uid;
      v_attr := v_attr || jsonb_build_object(t, jsonb_build_object(
        'source','fk:'||parent||'->'||gp,'matches',v_match,'mismatches',v_mism,'fk_attributed',v_c));
    END IF;
    v_counts := v_counts || jsonb_build_object(t, v_c);
    v_total := v_total + v_c;
  END LOOP;

  UPDATE public.fsaos_backfill_run
     SET finished_at = clock_timestamp(),
         duration_ms = (EXTRACT(EPOCH FROM (clock_timestamp() - v_started))*1000)::bigint,
         layer_counts = v_counts,
         attribution_summary = v_attr,
         total_rows = v_total,
         status = 'done'
   WHERE id = v_run_id;

  RETURN QUERY SELECT k, (v_counts->>k)::bigint FROM jsonb_object_keys(v_counts) k;
END $function$;
