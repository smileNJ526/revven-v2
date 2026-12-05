-- Drop the existing public prompts policy
DROP POLICY IF EXISTS "Anyone can view public prompts" ON public.prompts;

-- Create new policy: Only elite members and admins can view public community prompts
CREATE POLICY "Elite members can view public prompts"
ON public.prompts
FOR SELECT
USING (
  is_public = true 
  AND (
    public.has_role(auth.uid(), 'elite_member'::app_role)
    OR public.has_role(auth.uid(), 'admin'::app_role)
  )
);