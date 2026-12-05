CREATE OR REPLACE FUNCTION public.complete_elite_signup(
  _user_id uuid, _invite_code text, _signup_source text DEFAULT 'infinity'
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.user_roles (user_id, role)
  VALUES (_user_id, 'elite_member')
  ON CONFLICT (user_id, role) DO NOTHING;

  INSERT INTO public.invite_codes (code, created_by, max_uses, membership_tier, notes)
  VALUES (_invite_code, _user_id, 999999, 'elite', 'Pro Account - Unlimited Invites');

  UPDATE public.profiles
  SET signup_source = _signup_source
  WHERE id = _user_id;
END;
$$;