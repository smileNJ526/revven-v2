-- Create invite codes table
CREATE TABLE public.invite_codes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  used_by UUID REFERENCES auth.users(id),
  used_at TIMESTAMP WITH TIME ZONE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  max_uses INTEGER NOT NULL DEFAULT 1,
  use_count INTEGER NOT NULL DEFAULT 0,
  notes TEXT
);

-- Enable RLS
ALTER TABLE public.invite_codes ENABLE ROW LEVEL SECURITY;

-- Only admins can view all invite codes
CREATE POLICY "Admins can view all invite codes"
ON public.invite_codes
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.is_admin = true
  )
);

-- Only admins can create invite codes
CREATE POLICY "Admins can create invite codes"
ON public.invite_codes
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.is_admin = true
  )
);

-- Only admins can update invite codes
CREATE POLICY "Admins can update invite codes"
ON public.invite_codes
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.is_admin = true
  )
);

-- Function to validate and consume invite code (public access needed for signup)
CREATE OR REPLACE FUNCTION public.validate_invite_code(invite_code TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Check if code exists, is active, and has available uses
  RETURN EXISTS (
    SELECT 1 FROM public.invite_codes
    WHERE code = invite_code
      AND is_active = true
      AND use_count < max_uses
  );
END;
$$;

-- Function to mark invite code as used
CREATE OR REPLACE FUNCTION public.use_invite_code(invite_code TEXT, user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.invite_codes
  SET 
    use_count = use_count + 1,
    used_by = CASE WHEN use_count = 0 THEN user_id ELSE used_by END,
    used_at = CASE WHEN use_count = 0 THEN now() ELSE used_at END
  WHERE code = invite_code
    AND is_active = true
    AND use_count < max_uses;
END;
$$;