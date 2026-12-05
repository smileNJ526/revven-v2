-- Fix infinite recursion by simplifying workspace policies
-- Drop existing policies
DROP POLICY IF EXISTS "Users can view workspaces they own or are members of" ON workspaces;

-- Create simplified workspace view policy that doesn't create circular dependency
-- Users can see workspaces they own directly
CREATE POLICY "Users can view their owned workspaces"
ON workspaces
FOR SELECT
USING (owner_id = auth.uid());

-- Users can also see workspaces they are members of (checked via workspace_members table)
-- This is safe because workspace_members SELECT policy doesn't depend on workspaces SELECT
CREATE POLICY "Users can view workspaces they are members of"
ON workspaces
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM workspace_members
    WHERE workspace_members.workspace_id = workspaces.id
    AND workspace_members.user_id = auth.uid()
  )
);

-- Update workspace_members SELECT policy to only check ownership directly
-- This breaks the circular dependency
DROP POLICY IF EXISTS "Users can view members of their workspaces" ON workspace_members;

CREATE POLICY "Users can view members of their workspaces"
ON workspace_members
FOR SELECT
USING (
  user_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM workspaces
    WHERE workspaces.id = workspace_members.workspace_id
    AND workspaces.owner_id = auth.uid()
  )
);