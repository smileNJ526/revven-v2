-- Create a security definer function to create invite codes for new elite signups
-- This bypasses RLS since the session doesn't immediately reflect the new role
CREATE OR REPLACE FUNCTION public.create_elite_invite_code_for_new_user(
  _user_id uuid,
  _code text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Verify this is being called for the authenticated user
  IF auth.uid() != _user_id THEN
    RAISE EXCEPTION 'Unauthorized: Can only create invite code for yourself';
  END IF;

  -- Create the invite code
  INSERT INTO public.invite_codes (
    code,
    created_by,
    membership_tier,
    max_uses,
    is_active
  ) VALUES (
    _code,
    _user_id,
    'elite',
    100,
    true
  );
END;
$$;