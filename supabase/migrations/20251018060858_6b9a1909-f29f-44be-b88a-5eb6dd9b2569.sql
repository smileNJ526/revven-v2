-- Remove the circular dependency by NOT checking workspaces table in workspace_members policies
DROP POLICY IF EXISTS "Owners can view all members of their workspaces" ON workspace_members;

-- Instead, rely on the fact that owners are ALSO members with role='owner'
-- So we can check if the user has owner/admin role in the SAME workspace
CREATE POLICY "Admins can view members in same workspace"
ON workspace_members
FOR SELECT
USING (
  user_id = auth.uid()
  OR (
    workspace_id IN (
      SELECT wm2.workspace_id 
      FROM workspace_members wm2
      WHERE wm2.user_id = auth.uid() 
      AND wm2.role IN ('owner', 'admin')
    )
  )
);