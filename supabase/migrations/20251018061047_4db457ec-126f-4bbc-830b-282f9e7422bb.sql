-- Create security definer function to check if user is owner/admin of a workspace
-- This bypasses RLS and prevents circular dependencies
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

-- Now update the workspace_members policy to use this function
DROP POLICY IF EXISTS "Users can view their own memberships" ON workspace_members;
DROP POLICY IF EXISTS "Admins can view members in same workspace" ON workspace_members;

-- Simple policies using the function
CREATE POLICY "Users can view their memberships"
ON workspace_members
FOR SELECT
USING (user_id = auth.uid());

CREATE POLICY "Admins can view workspace members"
ON workspace_members
FOR SELECT
USING (public.is_workspace_admin(auth.uid(), workspace_id));