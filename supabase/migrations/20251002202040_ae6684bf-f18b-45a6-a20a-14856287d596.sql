-- Fix 1: Block anonymous access to profiles table
CREATE POLICY "Block anonymous access to profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (true);

-- Fix 2: Create user_roles table for proper role management
CREATE TYPE public.app_role AS ENUM ('admin', 'user');

CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE (user_id, role)
);

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Only admins can view roles
CREATE POLICY "Admins can view all roles"
ON public.user_roles
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid() AND ur.role = 'admin'
  )
);

-- Only admins can manage roles
CREATE POLICY "Admins can insert roles"
ON public.user_roles
FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid() AND ur.role = 'admin'
  )
);

CREATE POLICY "Admins can delete roles"
ON public.user_roles
FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid() AND ur.role = 'admin'
  )
);

-- Fix 3: Create SECURITY DEFINER function to check roles
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

-- Fix 4: Migrate existing admin users to user_roles table
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'::app_role
FROM public.profiles
WHERE is_admin = true
ON CONFLICT (user_id, role) DO NOTHING;

-- Fix 5: Update all policies that check is_admin to use has_role function

-- Drop old admin policies on top_prompts
DROP POLICY IF EXISTS "Only admins can delete top prompts" ON public.top_prompts;
DROP POLICY IF EXISTS "Only admins can insert top prompts" ON public.top_prompts;
DROP POLICY IF EXISTS "Only admins can update top prompts" ON public.top_prompts;

-- Create new policies using has_role
CREATE POLICY "Only admins can delete top prompts"
ON public.top_prompts
FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Only admins can insert top prompts"
ON public.top_prompts
FOR INSERT
TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Only admins can update top prompts"
ON public.top_prompts
FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Update admin policies on invite_codes
DROP POLICY IF EXISTS "Admins can view all invite codes" ON public.invite_codes;
DROP POLICY IF EXISTS "Admins can create invite codes" ON public.invite_codes;
DROP POLICY IF EXISTS "Admins can update invite codes" ON public.invite_codes;

CREATE POLICY "Admins can view all invite codes"
ON public.invite_codes
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can create invite codes"
ON public.invite_codes
FOR INSERT
TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update invite codes"
ON public.invite_codes
FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Update admin policies on invite_requests
DROP POLICY IF EXISTS "Admins can view all invite requests" ON public.invite_requests;
DROP POLICY IF EXISTS "Admins can update invite requests" ON public.invite_requests;

CREATE POLICY "Admins can view all invite requests"
ON public.invite_requests
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update invite requests"
ON public.invite_requests
FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Update grant_invites_to_user function
CREATE OR REPLACE FUNCTION public.grant_invites_to_user(target_user_id uuid, invite_count integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  -- Check if caller is admin using new has_role function
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Unauthorized: Admin access required';
  END IF;

  -- Grant invites
  UPDATE public.profiles
  SET available_invites = available_invites + invite_count
  WHERE id = target_user_id;
END;
$function$;

-- Update grant_invites_to_all_users function
CREATE OR REPLACE FUNCTION public.grant_invites_to_all_users(invite_count integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  -- Check if caller is admin using new has_role function
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Unauthorized: Admin access required';
  END IF;

  -- Grant invites to all non-admin users
  UPDATE public.profiles
  SET available_invites = available_invites + invite_count
  WHERE NOT public.has_role(id, 'admin');
END;
$function$;

-- Update get_all_users_for_admin function
CREATE OR REPLACE FUNCTION public.get_all_users_for_admin()
RETURNS TABLE(id uuid, email text, display_name text, created_at timestamp with time zone, total_prompts_transformed integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  -- Check if caller is admin using new has_role function
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Unauthorized: Admin access required';
  END IF;

  -- Return all users
  RETURN QUERY
  SELECT 
    profiles.id,
    profiles.email,
    profiles.display_name,
    profiles.created_at,
    profiles.total_prompts_transformed
  FROM public.profiles
  ORDER BY profiles.created_at DESC;
END;
$function$;