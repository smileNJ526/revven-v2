-- Recreate the view with proper security settings to avoid security definer issues
DROP VIEW IF EXISTS public.profiles_with_roles;

CREATE VIEW public.profiles_with_roles 
WITH (security_invoker = true)
AS
SELECT 
  p.id,
  p.email,
  p.display_name,
  p.avatar_url,
  p.affiliate_link,
  p.referrer_affiliate_link,
  p.created_at,
  p.total_prompts_transformed,
  p.available_invites,
  p.is_admin,
  COALESCE(
    (SELECT true FROM public.user_roles ur WHERE ur.user_id = p.id AND ur.role = 'elite_member'::app_role),
    false
  ) as is_elite
FROM public.profiles p;