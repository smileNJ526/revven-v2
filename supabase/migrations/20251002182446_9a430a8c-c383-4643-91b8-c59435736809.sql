-- Add available invites to profiles
ALTER TABLE public.profiles ADD COLUMN available_invites integer DEFAULT 5 NOT NULL;

-- Update existing users to have 5 invites
UPDATE public.profiles SET available_invites = 5 WHERE available_invites IS NULL;

-- Create invite requests table
CREATE TABLE public.invite_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  message text,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  resolved_at timestamp with time zone,
  resolved_by uuid REFERENCES public.profiles(id)
);

-- Enable RLS on invite_requests
ALTER TABLE public.invite_requests ENABLE ROW LEVEL SECURITY;

-- Users can view their own requests
CREATE POLICY "Users can view their own invite requests"
ON public.invite_requests FOR SELECT
USING (auth.uid() = user_id);

-- Users can create their own requests
CREATE POLICY "Users can create invite requests"
ON public.invite_requests FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Admins can view all requests
CREATE POLICY "Admins can view all invite requests"
ON public.invite_requests FOR SELECT
USING (EXISTS (
  SELECT 1 FROM public.profiles 
  WHERE profiles.id = auth.uid() AND profiles.is_admin = true
));

-- Admins can update requests
CREATE POLICY "Admins can update invite requests"
ON public.invite_requests FOR UPDATE
USING (EXISTS (
  SELECT 1 FROM public.profiles 
  WHERE profiles.id = auth.uid() AND profiles.is_admin = true
));

-- Update invite_codes RLS to allow users to view their own codes
CREATE POLICY "Users can view their own invite codes"
ON public.invite_codes FOR SELECT
USING (auth.uid() = created_by);

-- Allow users to create codes if they have available invites
CREATE POLICY "Users can create invite codes if they have invites"
ON public.invite_codes FOR INSERT
WITH CHECK (
  auth.uid() = created_by AND
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.available_invites > 0
  )
);

-- Function to grant invites to a specific user
CREATE OR REPLACE FUNCTION public.grant_invites_to_user(target_user_id uuid, invite_count integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Check if caller is admin
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE profiles.id = auth.uid() AND profiles.is_admin = true
  ) THEN
    RAISE EXCEPTION 'Unauthorized: Admin access required';
  END IF;

  -- Grant invites
  UPDATE public.profiles
  SET available_invites = available_invites + invite_count
  WHERE id = target_user_id;
END;
$$;

-- Function to grant invites to all users
CREATE OR REPLACE FUNCTION public.grant_invites_to_all_users(invite_count integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Check if caller is admin
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE profiles.id = auth.uid() AND profiles.is_admin = true
  ) THEN
    RAISE EXCEPTION 'Unauthorized: Admin access required';
  END IF;

  -- Grant invites to all users
  UPDATE public.profiles
  SET available_invites = available_invites + invite_count
  WHERE is_admin = false;
END;
$$;

-- Update handle_new_user to set available_invites
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, display_name, available_invites)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
    5
  );
  RETURN NEW;
END;
$$;

-- Trigger to decrement available invites when code is created
CREATE OR REPLACE FUNCTION public.decrement_user_invites()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only decrement if created by a non-admin user
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = NEW.created_by AND profiles.is_admin = true
  ) THEN
    UPDATE public.profiles
    SET available_invites = available_invites - 1
    WHERE id = NEW.created_by AND available_invites > 0;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_invite_code_created
  AFTER INSERT ON public.invite_codes
  FOR EACH ROW EXECUTE FUNCTION public.decrement_user_invites();