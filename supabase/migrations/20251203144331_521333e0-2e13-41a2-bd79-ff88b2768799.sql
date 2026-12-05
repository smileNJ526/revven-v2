-- Update admin_adjust_video_credits to use email instead of UUID
CREATE OR REPLACE FUNCTION public.admin_adjust_video_credits(
  target_user_email text,
  credits_to_add integer,
  reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id uuid;
  v_current_credits integer;
  v_new_credits integer;
BEGIN
  -- Verify caller is admin
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Unauthorized: Admin access required';
  END IF;

  -- Look up user by email from profiles table
  SELECT id INTO v_user_id
  FROM public.profiles
  WHERE email = lower(target_user_email);

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'User not found with email: %', target_user_email;
  END IF;

  -- Get current credits or create plan if doesn't exist
  SELECT video_credits INTO v_current_credits
  FROM public.user_video_plans
  WHERE user_id = v_user_id;

  IF v_current_credits IS NULL THEN
    -- Create a new plan with the credits
    INSERT INTO public.user_video_plans (user_id, video_credits)
    VALUES (v_user_id, GREATEST(0, credits_to_add))
    RETURNING video_credits INTO v_new_credits;
  ELSE
    -- Update existing plan
    v_new_credits := GREATEST(0, v_current_credits + credits_to_add);
    
    UPDATE public.user_video_plans
    SET video_credits = v_new_credits,
        updated_at = now()
    WHERE user_id = v_user_id;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'user_id', v_user_id,
    'email', target_user_email,
    'previous_credits', COALESCE(v_current_credits, 0),
    'credits_added', credits_to_add,
    'new_credits', v_new_credits,
    'reason', reason
  );
END;
$$;