CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  existing_profile_id uuid;
BEGIN
  -- Check for orphaned profile (profile exists but auth user was deleted)
  SELECT id INTO existing_profile_id
  FROM public.profiles
  WHERE email = NEW.email
    AND NOT EXISTS (SELECT 1 FROM auth.users WHERE id = profiles.id);
  
  IF existing_profile_id IS NOT NULL THEN
    -- Re-link all data to the new user ID
    UPDATE public.prompts SET user_id = NEW.id WHERE user_id = existing_profile_id;
    UPDATE public.conversations SET user_id = NEW.id WHERE user_id = existing_profile_id;
    UPDATE public.messages SET user_id = NEW.id WHERE user_id = existing_profile_id;
    UPDATE public.invite_requests SET user_id = NEW.id WHERE user_id = existing_profile_id;
    -- Update the orphaned profile to use the new user ID
    UPDATE public.profiles SET id = NEW.id WHERE id = existing_profile_id;
  ELSE
    -- Normal signup - create new profile
    INSERT INTO public.profiles (id, email, display_name, available_invites)
    VALUES (
      NEW.id,
      NEW.email,
      COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
      5
    );
  END IF;
  
  RETURN NEW;
END;
$$;