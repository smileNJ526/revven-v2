
-- Drop the restrictive beast-only policy
DROP POLICY IF EXISTS "Beast users can create workspaces" ON public.workspaces;

-- Create a new policy that allows beast, elite, and admin users to create workspaces
CREATE POLICY "Beast, Elite, and Admin users can create workspaces" 
ON public.workspaces
FOR INSERT
TO public
WITH CHECK (
  auth.uid() = owner_id AND (
    has_role(auth.uid(), 'beast'::app_role) OR 
    has_role(auth.uid(), 'elite_member'::app_role) OR 
    has_role(auth.uid(), 'admin'::app_role)
  )
);
