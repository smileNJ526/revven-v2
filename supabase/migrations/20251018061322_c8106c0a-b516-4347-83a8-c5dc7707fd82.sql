-- Drop ALL existing workspace_members SELECT policies by exact name
DROP POLICY IF EXISTS "Admins can view workspace members" ON workspace_members;
DROP POLICY IF EXISTS "Admins view all workspace members" ON workspace_members;
DROP POLICY IF EXISTS "Users can view their memberships" ON workspace_members;
DROP POLICY IF EXISTS "Users can view their own workspace memberships" ON workspace_members;
DROP POLICY IF EXISTS "View own membership" ON workspace_members;

-- Create ONE simple policy for viewing own membership
CREATE POLICY "workspace_members_select_own"
ON workspace_members
FOR SELECT
USING (user_id = auth.uid());

-- Create ONE policy for admins using security definer function
CREATE POLICY "workspace_members_select_admin"
ON workspace_members
FOR SELECT
USING (public.is_workspace_admin(auth.uid(), workspace_id));