-- Fix the check_gamma_quota function to handle race condition
CREATE OR REPLACE FUNCTION public.check_gamma_quota(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_plan RECORD;
  v_current_month_start DATE;
  v_used INTEGER;
BEGIN
  v_current_month_start := DATE_TRUNC('month', CURRENT_DATE)::DATE;
  
  -- Get or create user plan using INSERT ... ON CONFLICT
  INSERT INTO user_gamma_plans (user_id, plan_type, monthly_limit, current_month_usage, last_reset_date)
  VALUES (p_user_id, 'free', 10, 0, v_current_month_start)
  ON CONFLICT (user_id) DO NOTHING;
  
  -- Now get the plan
  SELECT * INTO v_plan
  FROM user_gamma_plans
  WHERE user_id = p_user_id;
  
  -- Reset usage if it's a new month
  IF v_plan.last_reset_date < v_current_month_start THEN
    UPDATE user_gamma_plans
    SET current_month_usage = 0,
        last_reset_date = v_current_month_start,
        updated_at = now()
    WHERE user_id = p_user_id
    RETURNING * INTO v_plan;
  END IF;
  
  -- Count successful generations this month
  SELECT COUNT(*) INTO v_used
  FROM gamma_generations
  WHERE user_id = p_user_id
    AND success = true
    AND created_at >= v_current_month_start;
  
  -- Return quota information
  RETURN jsonb_build_object(
    'used', v_used,
    'limit', v_plan.monthly_limit,
    'remaining', GREATEST(0, v_plan.monthly_limit - v_used),
    'exceeded', v_used >= v_plan.monthly_limit,
    'plan_type', v_plan.plan_type
  );
END;
$$;