-- First, drop and recreate the storage policy that depends on is_admin
DROP POLICY IF EXISTS "Admins can upload prompt images for library" ON storage.objects;

CREATE POLICY "Admins can upload prompt images for library"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'prompt-images' 
  AND has_role(auth.uid(), 'admin'::app_role)
);

-- Drop and recreate the profiles_with_roles view without is_admin
DROP VIEW IF EXISTS public.profiles_with_roles;

CREATE VIEW public.profiles_with_roles AS
SELECT 
  p.id,
  p.email,
  p.display_name,
  p.avatar_url,
  p.created_at,
  p.total_prompts_transformed,
  p.available_invites,
  p.affiliate_link,
  p.referrer_affiliate_link,
  EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE user_id = p.id AND role = 'admin'::app_role
  ) as is_admin,
  EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE user_id = p.id AND role = 'elite_member'::app_role
  ) as is_elite,
  EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE user_id = p.id AND role = 'beast'::app_role
  ) as is_beast
FROM public.profiles p;

-- Now we can safely drop the is_admin column from profiles
ALTER TABLE public.profiles DROP COLUMN is_admin;

-- Update waitlist RLS policy to use has_role() instead of profiles.is_admin
DROP POLICY IF EXISTS "Admins can view waitlist" ON public.waitlist;

CREATE POLICY "Admins can view waitlist" 
ON public.waitlist 
FOR SELECT 
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));