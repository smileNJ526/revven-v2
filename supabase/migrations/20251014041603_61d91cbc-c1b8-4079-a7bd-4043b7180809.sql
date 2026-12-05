-- Fix waitlist RLS policy to use proper has_role function
-- Drop the old policy that checks is_admin directly
DROP POLICY IF EXISTS "Admins can view waitlist" ON public.waitlist;

-- Create new policy using the secure has_role function
CREATE POLICY "Admins can view waitlist"
ON public.waitlist
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));