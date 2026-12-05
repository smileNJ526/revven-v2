-- Update signup trigger to handle referrer affiliate links from shared prompts
CREATE OR REPLACE FUNCTION public.process_invite_code_on_signup()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  invite_code_value text;
  referrer_affiliate text;
  direct_referrer_link text;
BEGIN
  -- Get invite code and direct referrer link from user metadata
  SELECT 
    raw_user_meta_data->>'invite_code',
    raw_user_meta_data->>'referrer_affiliate_link'
  INTO invite_code_value, direct_referrer_link
  FROM auth.users
  WHERE id = NEW.id;

  -- Prioritize direct referrer link from shared prompts over invite code referrer
  IF direct_referrer_link IS NOT NULL AND direct_referrer_link != '' THEN
    referrer_affiliate := direct_referrer_link;
  ELSIF invite_code_value IS NOT NULL AND invite_code_value != '' THEN
    -- Get referrer's affiliate link from invite code creator
    SELECT p.affiliate_link INTO referrer_affiliate
    FROM public.invite_codes ic
    JOIN public.profiles p ON ic.created_by = p.id
    WHERE ic.code = invite_code_value
    LIMIT 1;
  END IF;
  
  -- Store referrer's affiliate link on new user's profile if found
  IF referrer_affiliate IS NOT NULL AND referrer_affiliate != '' THEN
    UPDATE public.profiles
    SET referrer_affiliate_link = referrer_affiliate
    WHERE id = NEW.id;
  END IF;
  
  -- Process the invite code (existing functionality)
  IF invite_code_value IS NOT NULL AND invite_code_value != '' THEN
    PERFORM public.use_invite_code(invite_code_value, NEW.id);
  END IF;

  RETURN NEW;
END;
$function$;