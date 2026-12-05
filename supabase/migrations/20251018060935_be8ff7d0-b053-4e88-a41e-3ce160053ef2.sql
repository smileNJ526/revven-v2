-- Clean slate - drop all workspace_members SELECT policies and recreate with security definer function
DROP POLICY IF EXISTS "Users can view their memberships" ON workspace_members;
DROP POLICY IF EXISTS "Admins can view workspace members" ON workspace_members;
DROP POLICY IF EXISTS "Users can view their own memberships" ON workspace_members;
DROP POLICY IF EXISTS "Admins can view members in same workspace" ON workspace_members;

-- Create the security definer function if it doesn't exist
CREATE OR REPLACE FUNCTION public.is_workspace_admin(_user_id uuid, _workspace_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM workspace_members
    WHERE workspace_id = _workspace_id
    AND user_id = _user_id
    AND role IN ('owner', 'admin')
  )
$$;

-- Create clean policies
CREATE POLICY "View own membership"
ON workspace_members
FOR SELECT
USING (user_id = auth.uid());

CREATE POLICY "Admins view all workspace members"
ON workspace_members
FOR SELECT
USING (public.is_workspace_admin(auth.uid(), workspace_id));