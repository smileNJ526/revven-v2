-- Add signup source tracking to profiles table
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS signup_source text DEFAULT 'standard';

-- Add index for faster filtering
CREATE INDEX IF NOT EXISTS idx_profiles_signup_source ON public.profiles(signup_source);

-- Add comment for documentation
COMMENT ON COLUMN public.profiles.signup_source IS 'Tracks where the user signed up from (standard, infinity, etc.)';

-- Update the complete_elite_signup function to accept signup source
CREATE OR REPLACE FUNCTION complete_elite_signup(_user_id uuid, _invite_code text, _signup_source text DEFAULT 'infinity')
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Assign elite_member role
  INSERT INTO user_roles (user_id, role)
  VALUES (_user_id, 'elite_member')
  ON CONFLICT (user_id, role) DO NOTHING;

  -- Create invite code with unlimited uses
  INSERT INTO invite_codes (code, created_by, max_uses, membership_tier, notes)
  VALUES (_invite_code, _user_id, 999999, 'elite', 'Infinity 2.0 Account - Unlimited Invites');

  -- Update profile with signup source
  UPDATE public.profiles
  SET signup_source = _signup_source
  WHERE id = _user_id;
END;
$$;