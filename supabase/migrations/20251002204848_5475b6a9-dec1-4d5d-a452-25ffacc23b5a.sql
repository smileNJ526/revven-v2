-- Add membership_tier to invite_codes table
ALTER TABLE public.invite_codes 
ADD COLUMN IF NOT EXISTS membership_tier text NOT NULL DEFAULT 'basic' CHECK (membership_tier IN ('elite', 'basic'));

-- Update use_invite_code function to assign role based on tier
CREATE OR REPLACE FUNCTION public.use_invite_code(invite_code text, user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  code_tier text;
BEGIN
  -- Get the membership tier of the invite code
  SELECT membership_tier INTO code_tier
  FROM public.invite_codes
  WHERE code = invite_code
    AND is_active = true
    AND use_count < max_uses;

  -- Update invite code usage
  UPDATE public.invite_codes
  SET 
    use_count = use_count + 1,
    used_by = CASE WHEN use_count = 0 THEN user_id ELSE used_by END,
    used_at = CASE WHEN use_count = 0 THEN now() ELSE used_at END
  WHERE code = invite_code
    AND is_active = true
    AND use_count < max_uses;

  -- Assign role based on membership tier
  IF code_tier = 'elite' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (user_id, 'elite_member'::app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  ELSE
    INSERT INTO public.user_roles (user_id, role)
    VALUES (user_id, 'user'::app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
END;
$$;

-- Update decrement_user_invites to not decrement for elite members
CREATE OR REPLACE FUNCTION public.decrement_user_invites()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  -- Don't decrement for admins or elite members (they have unlimited)
  IF NOT (
    public.has_role(NEW.created_by, 'admin'::app_role) OR 
    public.has_role(NEW.created_by, 'elite_member'::app_role)
  ) THEN
    UPDATE public.profiles
    SET available_invites = available_invites - 1
    WHERE id = NEW.created_by AND available_invites > 0;
  END IF;
  RETURN NEW;
END;
$$;

-- Update RLS policy for invite code creation - only admins can create elite codes
DROP POLICY IF EXISTS "Users can create invite codes if they have invites" ON public.invite_codes;

CREATE POLICY "Users can create basic codes if they have invites"
ON public.invite_codes
FOR INSERT
WITH CHECK (
  auth.uid() = created_by 
  AND membership_tier = 'basic'
  AND (
    public.has_role(auth.uid(), 'admin'::app_role) OR
    public.has_role(auth.uid(), 'elite_member'::app_role) OR
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid() AND profiles.available_invites > 0
    )
  )
);

CREATE POLICY "Admins can create elite codes"
ON public.invite_codes
FOR INSERT
WITH CHECK (
  auth.uid() = created_by 
  AND membership_tier = 'elite'
  AND public.has_role(auth.uid(), 'admin'::app_role)
);

-- Add admin function to change user membership tier
CREATE OR REPLACE FUNCTION public.change_user_tier(target_user_id uuid, new_tier text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  -- Check if caller is admin
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Unauthorized: Admin access required';
  END IF;

  -- Remove existing non-admin roles
  DELETE FROM public.user_roles
  WHERE user_id = target_user_id 
    AND role IN ('user'::app_role, 'elite_member'::app_role);

  -- Add new role based on tier
  IF new_tier = 'elite' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (target_user_id, 'elite_member'::app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  ELSE
    INSERT INTO public.user_roles (user_id, role)
    VALUES (target_user_id, 'user'::app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
END;
$$;