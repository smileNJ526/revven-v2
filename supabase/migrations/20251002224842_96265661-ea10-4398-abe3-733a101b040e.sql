-- Drop the existing function and recreate with proper parameter naming
DROP FUNCTION IF EXISTS public.use_invite_code(text, uuid);

CREATE FUNCTION public.use_invite_code(invite_code text, _user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  code_tier text;
  code_id uuid;
  current_use_count integer;
  max_use_count integer;
BEGIN
  -- Get the invite code details
  SELECT id, membership_tier, use_count, max_uses 
  INTO code_id, code_tier, current_use_count, max_use_count
  FROM public.invite_codes
  WHERE code = invite_code
    AND is_active = true;

  -- Check if code exists
  IF code_id IS NULL THEN
    RAISE EXCEPTION 'Invalid or inactive invite code';
  END IF;

  -- Check if code has already been used by this user
  IF EXISTS (
    SELECT 1 FROM public.invite_code_usage
    WHERE invite_code_id = code_id AND user_id = _user_id
  ) THEN
    RAISE EXCEPTION 'You have already used this invite code';
  END IF;

  -- Check if code has reached max uses
  IF current_use_count >= max_use_count THEN
    RAISE EXCEPTION 'This invite code has reached its maximum usage limit';
  END IF;

  -- Record the usage
  INSERT INTO public.invite_code_usage (invite_code_id, user_id)
  VALUES (code_id, _user_id);

  -- Update invite code usage count
  UPDATE public.invite_codes
  SET 
    use_count = use_count + 1,
    used_by = CASE WHEN use_count = 0 THEN _user_id ELSE used_by END,
    used_at = CASE WHEN use_count = 0 THEN now() ELSE used_at END
  WHERE id = code_id;

  -- Assign role based on membership tier
  IF code_tier = 'elite' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (_user_id, 'elite_member'::app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  ELSE
    INSERT INTO public.user_roles (user_id, role)
    VALUES (_user_id, 'user'::app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
END;
$$;