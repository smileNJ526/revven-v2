-- Use security definer function to break circular dependency
-- Drop the problematic policy
DROP POLICY IF EXISTS "Admins can view members in same workspace" ON workspace_members;
DROP POLICY IF EXISTS "Users can view their own memberships" ON workspace_members;

-- Create a security definer function to check if user is workspace admin/owner
CREATE OR REPLACE FUNCTION public.is_workspace_admin(_user_id uuid, _workspace_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members
    WHERE user_id = _user_id
      AND workspace_id = _workspace_id
      AND role IN ('owner', 'admin')
  )
$$;

-- Now create simple policies using the function
CREATE POLICY "Users can view their own workspace memberships"
ON workspace_members
FOR SELECT
USING (user_id = auth.uid());

CREATE POLICY "Admins can view workspace members"
ON workspace_members
FOR SELECT
USING (public.is_workspace_admin(auth.uid(), workspace_id));