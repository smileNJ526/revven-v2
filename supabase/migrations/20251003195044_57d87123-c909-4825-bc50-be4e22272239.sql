-- Create a security definer function to handle elite account signup
-- This function assigns the elite_member role and creates the invite code in one transaction
CREATE OR REPLACE FUNCTION public.complete_elite_signup(
  _user_id uuid,
  _invite_code text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Verify this is being called for the authenticated user
  IF auth.uid() != _user_id THEN
    RAISE EXCEPTION 'Unauthorized: Can only complete signup for yourself';
  END IF;

  -- Assign elite_member role
  INSERT INTO public.user_roles (user_id, role)
  VALUES (_user_id, 'elite_member'::app_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  -- Create elite invite code
  INSERT INTO public.invite_codes (
    code,
    created_by,
    membership_tier,
    max_uses,
    is_active
  ) VALUES (
    _invite_code,
    _user_id,
    'elite',
    100,
    true
  );
END;
$$;