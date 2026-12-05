-- Drop the old trigger if it exists
DROP TRIGGER IF EXISTS on_profile_created ON public.profiles;
DROP FUNCTION IF EXISTS public.process_invite_code_on_signup();

-- Create a function to process invite code after profile creation
CREATE OR REPLACE FUNCTION public.process_invite_code_on_signup()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  invite_code_value text;
BEGIN
  -- Get invite code from user metadata
  SELECT raw_user_meta_data->>'invite_code' INTO invite_code_value
  FROM auth.users
  WHERE id = NEW.id;

  -- If invite code exists, process it
  IF invite_code_value IS NOT NULL AND invite_code_value != '' THEN
    PERFORM public.use_invite_code(invite_code_value, NEW.id);
  END IF;

  RETURN NEW;
END;
$$;

-- Create trigger to run after profile is inserted
CREATE TRIGGER on_profile_created
  AFTER INSERT ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.process_invite_code_on_signup();