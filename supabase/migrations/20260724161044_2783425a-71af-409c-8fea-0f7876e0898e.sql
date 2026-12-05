
-- 1) Audit table for auth.users
CREATE TABLE IF NOT EXISTS public.auth_users_audit (
  id           BIGSERIAL PRIMARY KEY,
  occurred_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  event        TEXT NOT NULL,                -- INSERT | UPDATE | DELETE
  user_id      UUID,
  db_user      TEXT NOT NULL DEFAULT current_user,
  session_user_name TEXT NOT NULL DEFAULT session_user,
  application_name TEXT,
  client_addr  INET,
  txid         BIGINT NOT NULL DEFAULT txid_current(),
  old_row      JSONB,
  new_row      JSONB
);

CREATE INDEX IF NOT EXISTS auth_users_audit_user_idx ON public.auth_users_audit(user_id);
CREATE INDEX IF NOT EXISTS auth_users_audit_time_idx ON public.auth_users_audit(occurred_at DESC);

GRANT SELECT ON public.auth_users_audit TO authenticated;
GRANT ALL ON public.auth_users_audit TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.auth_users_audit_id_seq TO service_role;

ALTER TABLE public.auth_users_audit ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admins read auth users audit" ON public.auth_users_audit;
CREATE POLICY "admins read auth users audit"
  ON public.auth_users_audit FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

-- 2) Audit trigger function on auth.users
CREATE OR REPLACE FUNCTION public.auth_users_audit_fn()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $fn$
DECLARE
  v_app TEXT;
  v_addr INET;
BEGIN
  BEGIN
    v_app := current_setting('application_name', true);
  EXCEPTION WHEN OTHERS THEN v_app := NULL; END;
  BEGIN
    v_addr := inet_client_addr();
  EXCEPTION WHEN OTHERS THEN v_addr := NULL; END;

  INSERT INTO public.auth_users_audit(
    event, user_id, application_name, client_addr, old_row, new_row
  )
  VALUES (
    TG_OP,
    COALESCE((CASE WHEN TG_OP = 'DELETE' THEN OLD.id ELSE NEW.id END)),
    v_app,
    v_addr,
    CASE WHEN TG_OP IN ('UPDATE','DELETE') THEN to_jsonb(OLD) END,
    CASE WHEN TG_OP IN ('UPDATE','INSERT') THEN to_jsonb(NEW) END
  );

  RETURN COALESCE(NEW, OLD);
EXCEPTION WHEN OTHERS THEN
  -- never break auth writes because of audit failures
  RETURN COALESCE(NEW, OLD);
END;
$fn$;

DROP TRIGGER IF EXISTS auth_users_audit_trg ON auth.users;
CREATE TRIGGER auth_users_audit_trg
AFTER INSERT OR UPDATE OR DELETE ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.auth_users_audit_fn();

-- 3) DLQ owner resolver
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

  -- Direct user_id on the payload/record
  BEGIN
    v_uid := NULLIF(p_payload->>'user_id','')::uuid;
  EXCEPTION WHEN OTHERS THEN v_uid := NULL; END;
  IF v_uid IS NOT NULL THEN RETURN v_uid; END IF;

  BEGIN
    v_uid := NULLIF(v_rec->>'user_id','')::uuid;
  EXCEPTION WHEN OTHERS THEN v_uid := NULL; END;
  IF v_uid IS NOT NULL THEN RETURN v_uid; END IF;

  -- Table-specific parent lookups
  IF v_table = 'messages' THEN
    SELECT c.user_id INTO v_uid
    FROM public.conversations c
    WHERE c.id = NULLIF(v_rec->>'conversation_id','')::uuid;
    RETURN v_uid;
  ELSIF v_table = 'tool_messages' THEN
    SELECT tc.user_id INTO v_uid
    FROM public.tool_conversations tc
    WHERE tc.id = NULLIF(v_rec->>'conversation_id','')::uuid;
    RETURN v_uid;
  ELSIF v_table = 'competitor_emails' THEN
    SELECT c.user_id INTO v_uid
    FROM public.competitors c
    WHERE c.id = NULLIF(v_rec->>'competitor_id','')::uuid;
    RETURN v_uid;
  ELSIF v_table = 'competitor_email_analysis' THEN
    SELECT c.user_id INTO v_uid
    FROM public.competitor_emails ce
    JOIN public.competitors c ON c.id = ce.competitor_id
    WHERE ce.id = NULLIF(v_rec->>'email_id','')::uuid;
    RETURN v_uid;
  ELSIF v_table = 'competitor_funnel_pages' OR v_table = 'competitor_optin_page_analysis' THEN
    SELECT c.user_id INTO v_uid
    FROM public.competitors c
    WHERE c.id = NULLIF(v_rec->>'competitor_id','')::uuid;
    RETURN v_uid;
  ELSIF v_table = 'knowledge_base_documents' THEN
    SELECT kb.user_id INTO v_uid
    FROM public.knowledge_bases kb
    WHERE kb.id = NULLIF(v_rec->>'knowledge_base_id','')::uuid;
    RETURN v_uid;
  ELSIF v_table = 'knowledge_base_chunks' THEN
    SELECT kb.user_id INTO v_uid
    FROM public.knowledge_base_documents d
    JOIN public.knowledge_bases kb ON kb.id = d.knowledge_base_id
    WHERE d.id = NULLIF(v_rec->>'document_id','')::uuid;
    RETURN v_uid;
  ELSIF v_table = 'brand_voice_responses' THEN
    SELECT bv.user_id INTO v_uid
    FROM public.brand_voices bv
    WHERE bv.id = NULLIF(v_rec->>'brand_voice_id','')::uuid;
    RETURN v_uid;
  ELSIF v_table = 'chat_memory' THEN
    SELECT c.user_id INTO v_uid
    FROM public.conversations c
    WHERE c.id = NULLIF(v_rec->>'conversation_id','')::uuid;
    RETURN v_uid;
  ELSIF v_table = 'funnel_blueprint_sections' THEN
    SELECT p.user_id INTO v_uid
    FROM public.funnel_blueprint_projects p
    WHERE p.id = NULLIF(v_rec->>'project_id','')::uuid;
    RETURN v_uid;
  ELSIF v_table = 'pack_items' THEN
    SELECT ip.user_id INTO v_uid
    FROM public.image_packs ip
    WHERE ip.id = NULLIF(v_rec->>'pack_id','')::uuid;
    RETURN v_uid;
  ELSIF v_table = 'users' OR v_table = 'profiles' THEN
    RETURN NULLIF(v_rec->>'id','')::uuid;
  END IF;

  RETURN NULL;
END;
$fn$;

-- 4) Scoped DLQ replay
CREATE OR REPLACE FUNCTION public.fsaos_dlq_replay_scoped(p_uids UUID[], p_limit INT DEFAULT 100000)
RETURNS TABLE(replayed BIGINT, scanned BIGINT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $fn$
DECLARE
  v_replayed BIGINT := 0;
  v_scanned  BIGINT := 0;
  r RECORD;
  v_uid UUID;
BEGIN
  FOR r IN
    SELECT id, payload
    FROM public.fsaos_ingest_dlq
    ORDER BY id
    LIMIT p_limit
  LOOP
    v_scanned := v_scanned + 1;
    v_uid := public.fsaos_dlq_resolve_uid(r.payload);
    IF v_uid IS NOT NULL AND v_uid = ANY(p_uids) THEN
      PERFORM pgmq.send('fsaos_ingest',
        jsonb_build_object('payload', r.payload, 'attempts', 0));
      DELETE FROM public.fsaos_ingest_dlq WHERE id = r.id;
      v_replayed := v_replayed + 1;
    END IF;
  END LOOP;

  RETURN QUERY SELECT v_replayed, v_scanned;
END;
$fn$;

REVOKE ALL ON FUNCTION public.fsaos_dlq_replay_scoped(uuid[], int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fsaos_dlq_replay_scoped(uuid[], int) TO service_role;
REVOKE ALL ON FUNCTION public.fsaos_dlq_resolve_uid(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fsaos_dlq_resolve_uid(jsonb) TO service_role;
