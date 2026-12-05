-- Update change_user_tier function to handle beast tier
CREATE OR REPLACE FUNCTION public.change_user_tier(target_user_id uuid, new_tier text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Check if caller is admin
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Unauthorized: Admin access required';
  END IF;

  -- Remove existing non-admin roles
  DELETE FROM public.user_roles
  WHERE user_id = target_user_id 
    AND role IN ('user'::app_role, 'elite_member'::app_role, 'beast'::app_role);

  -- Add new role based on tier
  IF new_tier = 'beast' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (target_user_id, 'beast'::app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  ELSIF new_tier = 'elite' THEN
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

-- Update profiles_with_roles view to include beast status
DROP VIEW IF EXISTS public.profiles_with_roles;

CREATE VIEW public.profiles_with_roles AS
SELECT 
  p.id,
  p.email,
  p.display_name,
  p.avatar_url,
  p.created_at,
  p.total_prompts_transformed,
  p.available_invites,
  p.is_admin,
  p.affiliate_link,
  p.referrer_affiliate_link,
  (SELECT true FROM public.user_roles ur WHERE ur.user_id = p.id AND ur.role = 'elite_member'::app_role) as is_elite,
  (SELECT true FROM public.user_roles ur WHERE ur.user_id = p.id AND ur.role = 'beast'::app_role) as is_beast
FROM public.profiles p;