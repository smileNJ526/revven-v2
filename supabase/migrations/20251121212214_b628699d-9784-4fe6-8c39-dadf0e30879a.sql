
-- Drop the existing function first
DROP FUNCTION IF EXISTS public.change_user_tier(uuid, text);

-- Recreate with improved error handling and logging
CREATE OR REPLACE FUNCTION public.change_user_tier(target_user_id uuid, new_tier text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  deleted_count integer;
  inserted_role app_role;
  result jsonb;
BEGIN
  -- Check if caller is admin
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Unauthorized: Admin access required';
  END IF;

  -- Validate target user exists
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = target_user_id) THEN
    RAISE EXCEPTION 'User not found: %', target_user_id;
  END IF;

  -- Validate tier value
  IF new_tier NOT IN ('basic', 'elite', 'beast') THEN
    RAISE EXCEPTION 'Invalid tier: %. Must be one of: basic, elite, beast', new_tier;
  END IF;

  -- Remove existing non-admin roles
  DELETE FROM public.user_roles
  WHERE user_id = target_user_id 
    AND role IN ('user'::app_role, 'elite_member'::app_role, 'beast'::app_role);
  
  GET DIAGNOSTICS deleted_count = ROW_COUNT;

  -- Determine which role to insert
  IF new_tier = 'beast' THEN
    inserted_role := 'beast'::app_role;
  ELSIF new_tier = 'elite' THEN
    inserted_role := 'elite_member'::app_role;
  ELSE
    inserted_role := 'user'::app_role;
  END IF;

  -- Add new role
  INSERT INTO public.user_roles (user_id, role)
  VALUES (target_user_id, inserted_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  -- Return success result with details
  result := jsonb_build_object(
    'success', true,
    'user_id', target_user_id,
    'new_tier', new_tier,
    'new_role', inserted_role,
    'deleted_count', deleted_count
  );

  RETURN result;
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION public.change_user_tier(uuid, text) TO authenticated;
