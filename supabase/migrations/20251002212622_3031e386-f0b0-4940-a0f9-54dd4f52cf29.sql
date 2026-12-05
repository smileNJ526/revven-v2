-- Drop the incorrectly scoped policy
DROP POLICY IF EXISTS "Users can view their own roles" ON public.user_roles;

-- Recreate with correct role scope
CREATE POLICY "Users can view their own roles"
ON public.user_roles
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);