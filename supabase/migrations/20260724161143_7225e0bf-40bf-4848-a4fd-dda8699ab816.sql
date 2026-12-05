CREATE OR REPLACE FUNCTION public.fsaos_dlq_resolve_uid(p_payload JSONB)
RETURNS UUID
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $fn$
DECLARE
  v_table TEXT := p_payload->>'source_table';
  v_rec   JSONB := COALESCE(p_payload->'record', p_payload->'old_record');
  v_uid   UUID;
BEGIN
  IF v_rec IS NULL THEN RETURN NULL; END IF;

  BEGIN v_uid := NULLIF(p_payload->>'user_id','')::uuid;
  EXCEPTION WHEN OTHERS THEN v_uid := NULL; END;
  IF v_uid IS NOT NULL THEN RETURN v_uid; END IF;

  BEGIN v_uid := NULLIF(v_rec->>'user_id','')::uuid;
  EXCEPTION WHEN OTHERS THEN v_uid := NULL; END;
  IF v_uid IS NOT NULL THEN RETURN v_uid; END IF;

  IF v_table = 'messages' THEN
    SELECT c.user_id INTO v_uid FROM public.conversations c
    WHERE c.id = NULLIF(v_rec->>'conversation_id','')::uuid;
    RETURN v_uid;
  ELSIF v_table = 'tool_messages' THEN
    SELECT tc.user_id INTO v_uid FROM public.tool_conversations tc
    WHERE tc.id = NULLIF(v_rec->>'conversation_id','')::uuid;
    RETURN v_uid;
  ELSIF v_table = 'competitor_emails' THEN
    SELECT c.user_id INTO v_uid FROM public.competitors c
    WHERE c.id = NULLIF(v_rec->>'competitor_id','')::uuid;
    RETURN v_uid;
  ELSIF v_table = 'competitor_email_analysis' THEN
    SELECT c.user_id INTO v_uid FROM public.competitor_emails ce
    JOIN public.competitors c ON c.id = ce.competitor_id
    WHERE ce.id = NULLIF(v_rec->>'email_id','')::uuid;
    RETURN v_uid;
  ELSIF v_table IN ('competitor_funnel_pages','competitor_optin_page_analysis') THEN
    SELECT c.user_id INTO v_uid FROM public.competitors c
    WHERE c.id = NULLIF(v_rec->>'competitor_id','')::uuid;
    RETURN v_uid;
  ELSIF v_table = 'knowledge_base_documents' THEN
    SELECT kb.user_id INTO v_uid FROM public.knowledge_bases kb
    WHERE kb.id = NULLIF(v_rec->>'kb_id','')::uuid;
    RETURN v_uid;
  ELSIF v_table = 'knowledge_base_chunks' THEN
    SELECT kb.user_id INTO v_uid
    FROM public.knowledge_base_documents d
    JOIN public.knowledge_bases kb ON kb.id = d.kb_id
    WHERE d.id = NULLIF(v_rec->>'document_id','')::uuid;
    RETURN v_uid;
  ELSIF v_table = 'brand_voice_responses' THEN
    SELECT bv.user_id INTO v_uid FROM public.brand_voices bv
    WHERE bv.id = NULLIF(v_rec->>'brand_voice_id','')::uuid;
    RETURN v_uid;
  ELSIF v_table = 'chat_memory' THEN
    SELECT c.user_id INTO v_uid FROM public.conversations c
    WHERE c.id = NULLIF(v_rec->>'conversation_id','')::uuid;
    RETURN v_uid;
  ELSIF v_table = 'funnel_blueprint_sections' THEN
    SELECT p.user_id INTO v_uid FROM public.funnel_blueprint_projects p
    WHERE p.id = NULLIF(v_rec->>'project_id','')::uuid;
    RETURN v_uid;
  ELSIF v_table = 'pack_items' THEN
    SELECT ip.user_id INTO v_uid FROM public.image_packs ip
    WHERE ip.id = NULLIF(v_rec->>'pack_id','')::uuid;
    RETURN v_uid;
  ELSIF v_table IN ('users','profiles') THEN
    RETURN NULLIF(v_rec->>'id','')::uuid;
  END IF;

  RETURN NULL;
END;
$fn$;