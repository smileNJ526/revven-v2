-- Fix profiles_with_roles view security issues
-- 1. Drop the existing view
DROP VIEW IF EXISTS public.profiles_with_roles;

-- 2. Recreate the view with security_invoker setting
CREATE VIEW public.profiles_with_roles
WITH (security_invoker = true)
AS
SELECT 
  p.id,
  p.created_at,
  p.total_prompts_transformed,
  p.available_invites,
  p.email,
  p.display_name,
  p.avatar_url,
  p.affiliate_link,
  p.referrer_affiliate_link,
  EXISTS(SELECT 1 FROM user_roles WHERE user_id = p.id AND role = 'admin') as is_admin,
  EXISTS(SELECT 1 FROM user_roles WHERE user_id = p.id AND role = 'elite_member') as is_elite,
  EXISTS(SELECT 1 FROM user_roles WHERE user_id = p.id AND role = 'beast') as is_beast
FROM profiles p;

-- 3. Enable RLS on the view
ALTER VIEW public.profiles_with_roles SET (security_invoker = true);

-- 4. Create RLS policies for the view
-- Note: In PostgreSQL, we need to create policies on the underlying table, not the view
-- But we've already set security_invoker=true which will enforce RLS of underlying tables

-- Add a comment to document the security model
COMMENT ON VIEW public.profiles_with_roles IS 'View with security_invoker=true - enforces RLS from underlying profiles and user_roles tables. Users can only see their own profile unless they are admins.';