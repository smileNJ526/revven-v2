
CREATE OR REPLACE FUNCTION public.fsaos_emit_lifecycle_unqualified(p_uid uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_user_rec jsonb;
  v_profile_rec jsonb;
BEGIN
  -- Build auth.users record explicitly guaranteeing email is present, emitted under unqualified 'users'
  SELECT jsonb_build_object(
    'id', au.id::text,
    'email', au.email,
    'phone', au.phone,
    'created_at', au.created_at,
    'updated_at', au.updated_at,
    'last_sign_in_at', au.last_sign_in_at,
    'email_confirmed_at', au.email_confirmed_at,
    'raw_user_meta_data', au.raw_user_meta_data,
    'raw_app_meta_data', au.raw_app_meta_data,
    'role', au.role,
    'aud', au.aud
  )
  INTO v_user_rec
  FROM auth.users au
  WHERE au.id = p_uid AND au.email IS NOT NULL AND au.email <> '';

  IF v_user_rec IS NULL THEN
    RETURN false;
  END IF;

  PERFORM public.fsaos_enqueue_row('users', p_uid, v_user_rec);

  -- Build profiles record explicitly with email + name fields
  SELECT jsonb_build_object(
    'id', p.id::text,
    'email', COALESCE(NULLIF(p.email, ''), v_user_rec->>'email'),
    'display_name', p.display_name,
    'avatar_url', p.avatar_url,
    'created_at', p.created_at,
    'affiliate_link', p.affiliate_link,
    'signup_source', p.signup_source
  )
  INTO v_profile_rec
  FROM public.profiles p
  WHERE p.id = p_uid;

  IF v_profile_rec IS NULL THEN
    -- Synthesize a minimal profile record if none exists locally
    v_profile_rec := jsonb_build_object(
      'id', p_uid::text,
      'email', v_user_rec->>'email',
      'display_name', split_part(v_user_rec->>'email', '@', 1),
      'created_at', v_user_rec->>'created_at'
    );
  END IF;

  PERFORM public.fsaos_enqueue_row('profiles', p_uid, v_profile_rec);

  RETURN true;
END;
$$;

GRANT EXECUTE ON FUNCTION public.fsaos_emit_lifecycle_unqualified(uuid) TO service_role;
