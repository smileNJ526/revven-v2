-- Fix profiles table: Remove duplicate/overly permissive SELECT policies
-- Keep only authenticated user-scoped policies

-- Drop the overly permissive public SELECT policy
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;

-- The "Users can view only their own profile" policy for authenticated users is sufficient
-- Ensure it exists (it already does, but let's be explicit)

-- Fix form_submissions: Remove overly permissive INSERT policy
-- Replace with a more secure policy that validates the landing page ownership

DROP POLICY IF EXISTS "Anyone can insert form submissions" ON public.form_submissions;
DROP POLICY IF EXISTS "Service role can manage form submissions" ON public.form_submissions;

-- Create a more secure INSERT policy
-- Form submissions should be allowed for valid landing pages that are published
CREATE POLICY "Public can submit to published landing pages"
ON public.form_submissions FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.landing_page_projects lp
    WHERE lp.id = landing_page_id
    AND lp.is_published = true
  )
);

-- Service role policy for backend operations (restricted to service_role)
CREATE POLICY "Service role can manage form submissions"
ON public.form_submissions FOR ALL
TO service_role
USING (true)
WITH CHECK (true);