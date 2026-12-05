-- Fix validate_invite_code to be case-insensitive and handle whitespace
CREATE OR REPLACE FUNCTION public.validate_invite_code(invite_code text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.invite_codes
    WHERE UPPER(TRIM(code)) = UPPER(TRIM(invite_code))
      AND is_active = true
      AND use_count < max_uses
  );
END;
$$;

-- Also fix use_invite_code to be case-insensitive and handle whitespace
CREATE OR REPLACE FUNCTION public.use_invite_code(invite_code text, _user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  code_tier text;
  code_id uuid;
  current_use_count integer;
  max_use_count integer;
  code_creator_id uuid;
BEGIN
  -- Case-insensitive lookup with trimming
  SELECT id, membership_tier, use_count, max_uses, created_by 
  INTO code_id, code_tier, current_use_count, max_use_count, code_creator_id
  FROM public.invite_codes
  WHERE UPPER(TRIM(code)) = UPPER(TRIM(invite_code))
    AND is_active = true;

  IF code_id IS NULL THEN
    RAISE EXCEPTION 'Invalid or inactive invite code';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.invite_code_usage
    WHERE invite_code_id = code_id AND user_id = _user_id
  ) THEN
    RAISE EXCEPTION 'You have already used this invite code';
  END IF;

  IF current_use_count >= max_use_count THEN
    RAISE EXCEPTION 'This invite code has reached its maximum usage limit';
  END IF;

  INSERT INTO public.invite_code_usage (invite_code_id, user_id)
  VALUES (code_id, _user_id);

  UPDATE public.invite_codes
  SET 
    use_count = use_count + 1,
    used_by = CASE WHEN use_count = 0 THEN _user_id ELSE used_by END,
    used_at = CASE WHEN use_count = 0 THEN now() ELSE used_at END
  WHERE id = code_id;

  IF code_tier = 'elite' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (_user_id, 'elite_member'::app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  ELSE
    INSERT INTO public.user_roles (user_id, role)
    VALUES (_user_id, 'user'::app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
  
  -- Update referrer_affiliate_link in the new user's profile
  UPDATE public.profiles
  SET referrer_affiliate_link = (
    SELECT affiliate_link FROM public.profiles WHERE id = code_creator_id
  )
  WHERE id = _user_id;
END;
$$;