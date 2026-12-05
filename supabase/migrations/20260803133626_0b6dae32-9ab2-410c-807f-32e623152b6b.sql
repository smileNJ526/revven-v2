CREATE OR REPLACE FUNCTION public.admin_export_active_users(p_days integer DEFAULT 30)
RETURNS TABLE(email text, display_name text, created_at timestamptz, last_sign_in_at timestamptz, roles text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    u.email::text,
    p.display_name,
    u.created_at,
    u.last_sign_in_at,
    (SELECT string_agg(r.role::text, ', ' ORDER BY r.role::text) FROM public.user_roles r WHERE r.user_id = u.id) AS roles
  FROM auth.users u
  LEFT JOIN public.profiles p ON p.id = u.id
  WHERE u.last_sign_in_at >= now() - make_interval(days => p_days)
    AND u.email IS NOT NULL
  ORDER BY u.last_sign_in_at DESC
$$;

REVOKE ALL ON FUNCTION public.admin_export_active_users(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_export_active_users(integer) TO service_role;