-- Fix overly permissive profiles RLS policy
-- Remove the dangerous policy that allows all authenticated users to see all profiles
DROP POLICY IF EXISTS "Block anonymous access to profiles" ON public.profiles;

-- Replace with properly scoped policies
-- Users can only view their own profile
CREATE POLICY "Users can view only their own profile"
ON public.profiles
FOR SELECT
TO authenticated
USING (auth.uid() = id);

-- Admins can view all profiles (for admin dashboard)
CREATE POLICY "Admins can view all profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));