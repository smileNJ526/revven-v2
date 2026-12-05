-- Completely remove circular dependencies by making policies independent
-- Drop all existing workspace and workspace_members SELECT policies
DROP POLICY IF EXISTS "Users can view their owned workspaces" ON workspaces;
DROP POLICY IF EXISTS "Users can view workspaces they are members of" ON workspaces;
DROP POLICY IF EXISTS "Users can view members of their workspaces" ON workspace_members;

-- Simple workspace owner policy (no joins)
CREATE POLICY "Owners can view their workspaces"
ON workspaces
FOR SELECT
USING (owner_id = auth.uid());

-- Simple workspace member policy - user must be a member
-- This checks workspace_members but workspace_members SELECT doesn't check workspaces
CREATE POLICY "Members can view their workspaces"
ON workspaces
FOR SELECT
USING (
  id IN (
    SELECT workspace_id 
    FROM workspace_members 
    WHERE user_id = auth.uid()
  )
);

-- Simple workspace_members policy - user can see if they're the member OR they're the workspace owner
-- To avoid circular dependency, we check ownership via a direct user_id match in workspace_members (owners are always members)
CREATE POLICY "Users can view workspace members"
ON workspace_members
FOR SELECT
USING (
  user_id = auth.uid() 
  OR workspace_id IN (
    SELECT workspace_id 
    FROM workspace_members 
    WHERE user_id = auth.uid() 
    AND role IN ('owner', 'admin')
  )
);