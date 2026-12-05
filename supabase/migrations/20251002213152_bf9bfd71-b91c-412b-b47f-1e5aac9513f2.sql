-- Create a view that includes elite status
CREATE OR REPLACE VIEW public.profiles_with_roles AS
SELECT 
  p.*,
  EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = p.id 
    AND ur.role = 'elite_member'::app_role
  ) as is_elite
FROM public.profiles p;

-- Grant access to the view
GRANT SELECT ON public.profiles_with_roles TO authenticated, anon;

-- Set security invoker so it uses the caller's permissions
ALTER VIEW public.profiles_with_roles SET (security_invoker = on);