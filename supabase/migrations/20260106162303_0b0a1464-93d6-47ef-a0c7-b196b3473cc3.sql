
-- Fix the check_gamma_quota function by removing references to non-existent columns
-- Instead, use the signup_source column which exists and indicates plan type

CREATE OR REPLACE FUNCTION public.check_gamma_quota(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_limit integer := 10; -- default limit
  v_used integer := 0;
  v_plan_type text := 'free';
  v_signup_source text;
BEGIN
  -- First check if user has a custom plan in user_gamma_plans
  SELECT monthly_limit, plan_type INTO v_limit, v_plan_type
  FROM user_gamma_plans
  WHERE user_id = p_user_id;

  -- If no custom plan found, derive from signup_source
  IF v_limit IS NULL THEN
    SELECT signup_source INTO v_signup_source
    FROM profiles
    WHERE id = p_user_id;
    
    -- Set limits based on signup_source
    CASE v_signup_source
      WHEN 'beast', 'beast_mode' THEN
        v_limit := 100;
        v_plan_type := 'beast';
      WHEN 'elite', 'pro' THEN
        v_limit := 50;
        v_plan_type := 'elite';
      ELSE
        v_limit := 10;
        v_plan_type := 'free';
    END CASE;
  END IF;

  -- Count only COMPLETED generations this month
  SELECT COUNT(*) INTO v_used
  FROM gamma_generations
  WHERE user_id = p_user_id
    AND created_at >= date_trunc('month', now())
    AND final_status = 'completed';

  RETURN jsonb_build_object(
    'used', v_used,
    'limit', v_limit,
    'remaining', GREATEST(0, v_limit - v_used),
    'exceeded', v_used >= v_limit,
    'plan_type', v_plan_type
  );
END;
$function$;
