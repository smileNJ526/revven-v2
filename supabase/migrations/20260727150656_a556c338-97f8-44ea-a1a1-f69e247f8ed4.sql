DROP FUNCTION IF EXISTS public.fsaos_enqueue_auth_user(uuid);

CREATE OR REPLACE FUNCTION public.fsaos_enqueue_auth_user(p_uid uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $$
DECLARE
  v_rec jsonb;
BEGIN
  SELECT to_jsonb(au)
       - 'encrypted_password' - 'confirmation_token' - 'recovery_token'
       - 'email_change_token_new' - 'email_change_token_current'
       - 'phone_change_token' - 'reauthentication_token'
    INTO v_rec
  FROM auth.users au
  WHERE au.id = p_uid;

  IF v_rec IS NULL THEN
    RETURN false;
  END IF;

  PERFORM public.fsaos_enqueue_row('auth.users', p_uid, v_rec);
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.fsaos_enqueue_auth_user(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fsaos_enqueue_auth_user(uuid) TO service_role;