-- Create function to allow admins to view all users
CREATE OR REPLACE FUNCTION public.get_all_users_for_admin()
RETURNS TABLE (
  id uuid,
  email text,
  display_name text,
  created_at timestamp with time zone,
  total_prompts_transformed integer
)
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
BEGIN
  -- Check if caller is admin
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE profiles.id = auth.uid() AND profiles.is_admin = true
  ) THEN
    RAISE EXCEPTION 'Unauthorized: Admin access required';
  END IF;

  -- Return all users
  RETURN QUERY
  SELECT 
    profiles.id,
    profiles.email,
    profiles.display_name,
    profiles.created_at,
    profiles.total_prompts_transformed
  FROM public.profiles
  ORDER BY profiles.created_at DESC;
END;
$$;