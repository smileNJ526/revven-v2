-- Fix the remaining circular dependency in workspace_members
DROP POLICY IF EXISTS "Users can view workspace members" ON workspace_members;

-- Simplest possible policy: users can only see their own membership records
-- Owners and admins will need a separate way to view all members
CREATE POLICY "Users can view their own memberships"
ON workspace_members
FOR SELECT
USING (user_id = auth.uid());

-- Add a policy for owners/admins to view members of workspaces they own
-- This checks the workspaces table but workspaces SELECT doesn't check workspace_members for owners
CREATE POLICY "Owners can view all members of their workspaces"
ON workspace_members
FOR SELECT
USING (
  workspace_id IN (
    SELECT id 
    FROM workspaces 
    WHERE owner_id = auth.uid()
  )
);