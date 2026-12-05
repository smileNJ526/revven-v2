-- Add column to store referrer's affiliate link on user profile
ALTER TABLE public.profiles ADD COLUMN referrer_affiliate_link text;

-- Update the signup trigger to store referrer's affiliate link
CREATE OR REPLACE FUNCTION public.process_invite_code_on_signup()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  invite_code_value text;
  referrer_affiliate text;
BEGIN
  -- Get invite code from user metadata
  SELECT raw_user_meta_data->>'invite_code' INTO invite_code_value
  FROM auth.users
  WHERE id = NEW.id;

  -- If invite code exists, process it and get referrer's affiliate link
  IF invite_code_value IS NOT NULL AND invite_code_value != '' THEN
    -- Get referrer's affiliate link
    SELECT p.affiliate_link INTO referrer_affiliate
    FROM public.invite_codes ic
    JOIN public.profiles p ON ic.created_by = p.id
    WHERE ic.code = invite_code_value
    LIMIT 1;
    
    -- Store referrer's affiliate link on new user's profile
    UPDATE public.profiles
    SET referrer_affiliate_link = referrer_affiliate
    WHERE id = NEW.id;
    
    -- Process the invite code (existing functionality)
    PERFORM public.use_invite_code(invite_code_value, NEW.id);
  END IF;

  RETURN NEW;
END;
$function$;