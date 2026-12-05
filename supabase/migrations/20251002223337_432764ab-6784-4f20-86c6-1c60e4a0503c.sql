-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view their own usage" ON public.invite_code_usage;
DROP POLICY IF EXISTS "Admins can view all usage" ON public.invite_code_usage;

-- Create a table to track invite code usage per user
CREATE TABLE IF NOT EXISTS public.invite_code_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invite_code_id uuid NOT NULL REFERENCES public.invite_codes(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  used_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(invite_code_id, user_id)
);

-- Enable RLS
ALTER TABLE public.invite_code_usage ENABLE ROW LEVEL SECURITY;

-- Allow users to view their own usage
CREATE POLICY "Users can view their own usage"
ON public.invite_code_usage
FOR SELECT
USING (auth.uid() = user_id);

-- Allow admins to view all usage
CREATE POLICY "Admins can view all usage"
ON public.invite_code_usage
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

-- Update the use_invite_code function to prevent duplicate usage
CREATE OR REPLACE FUNCTION public.use_invite_code(invite_code text, user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  code_tier text;
  code_id uuid;
  current_use_count integer;
  max_use_count integer;
BEGIN
  -- Get the invite code details
  SELECT id, membership_tier, use_count, max_uses 
  INTO code_id, code_tier, current_use_count, max_use_count
  FROM public.invite_codes
  WHERE code = invite_code
    AND is_active = true;

  -- Check if code exists
  IF code_id IS NULL THEN
    RAISE EXCEPTION 'Invalid or inactive invite code';
  END IF;

  -- Check if code has already been used by this user
  IF EXISTS (
    SELECT 1 FROM public.invite_code_usage 
    WHERE invite_code_id = code_id AND user_id = user_id
  ) THEN
    RAISE EXCEPTION 'You have already used this invite code';
  END IF;

  -- Check if code has reached max uses
  IF current_use_count >= max_use_count THEN
    RAISE EXCEPTION 'This invite code has reached its maximum usage limit';
  END IF;

  -- Record the usage
  INSERT INTO public.invite_code_usage (invite_code_id, user_id)
  VALUES (code_id, user_id);

  -- Update invite code usage count
  UPDATE public.invite_codes
  SET 
    use_count = use_count + 1,
    used_by = CASE WHEN use_count = 0 THEN user_id ELSE used_by END,
    used_at = CASE WHEN use_count = 0 THEN now() ELSE used_at END
  WHERE id = code_id;

  -- Assign role based on membership tier
  IF code_tier = 'elite' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (user_id, 'elite_member'::app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  ELSE
    INSERT INTO public.user_roles (user_id, role)
    VALUES (user_id, 'user'::app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
END;
$$;