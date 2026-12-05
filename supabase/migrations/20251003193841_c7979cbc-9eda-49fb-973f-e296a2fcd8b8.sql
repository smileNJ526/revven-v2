-- Update RLS policy to allow elite_member role to create elite codes
DROP POLICY IF EXISTS "Admins can create elite codes" ON public.invite_codes;

CREATE POLICY "Admins and elite members can create elite codes" 
ON public.invite_codes 
FOR INSERT 
WITH CHECK (
  (auth.uid() = created_by) 
  AND (membership_tier = 'elite'::text) 
  AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'elite_member'::app_role))
);