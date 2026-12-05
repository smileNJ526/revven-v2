
-- Update check_gamma_quota to sync with user_roles when creating gamma plan records
CREATE OR REPLACE FUNCTION public.check_gamma_quota(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_plan RECORD;
  v_current_month_start DATE;
  v_used INTEGER;
  v_user_role TEXT;
  v_plan_type TEXT;
  v_monthly_limit INTEGER;
BEGIN
  v_current_month_start := DATE_TRUNC('month', CURRENT_DATE)::DATE;
  
  -- Check user's role from user_roles table
  SELECT role::text INTO v_user_role
  FROM user_roles
  WHERE user_id = p_user_id
  ORDER BY 
    CASE role::text
      WHEN 'admin' THEN 1
      WHEN 'infinity_member' THEN 2
      WHEN 'elite_member' THEN 3
      WHEN 'pro_member' THEN 4
      WHEN 'moderator' THEN 5
      WHEN 'user' THEN 6
      ELSE 7
    END
  LIMIT 1;
  
  -- Determine plan type and limit based on role
  CASE v_user_role
    WHEN 'admin' THEN
      v_plan_type := 'admin';
      v_monthly_limit := 999999;
    WHEN 'infinity_member' THEN
      v_plan_type := 'infinity';
      v_monthly_limit := 999999;
    WHEN 'elite_member' THEN
      v_plan_type := 'elite';
      v_monthly_limit := 999999;
    WHEN 'pro_member' THEN
      v_plan_type := 'pro';
      v_monthly_limit := 100;
    ELSE
      v_plan_type := 'free';
      v_monthly_limit := 10;
  END CASE;
  
  -- Insert with correct plan based on user's role, or update if role changed
  INSERT INTO user_gamma_plans (user_id, plan_type, monthly_limit, current_month_usage, last_reset_date)
  VALUES (p_user_id, v_plan_type, v_monthly_limit, 0, v_current_month_start)
  ON CONFLICT (user_id) DO UPDATE
  SET plan_type = EXCLUDED.plan_type,
      monthly_limit = EXCLUDED.monthly_limit
  WHERE user_gamma_plans.plan_type != EXCLUDED.plan_type;
  
  SELECT * INTO v_plan
  FROM user_gamma_plans
  WHERE user_id = p_user_id;
  
  IF v_plan.last_reset_date < v_current_month_start THEN
    UPDATE user_gamma_plans
    SET current_month_usage = 0,
        last_reset_date = v_current_month_start,
        updated_at = now()
    WHERE user_id = p_user_id
    RETURNING * INTO v_plan;
  END IF;
  
  SELECT COUNT(*) INTO v_used
  FROM gamma_generations
  WHERE user_id = p_user_id
    AND success = true
    AND created_at >= v_current_month_start;
  
  RETURN jsonb_build_object(
    'used', v_used,
    'limit', v_plan.monthly_limit,
    'remaining', GREATEST(0, v_plan.monthly_limit - v_used),
    'exceeded', v_used >= v_plan.monthly_limit,
    'plan_type', v_plan.plan_type
  );
END;
$$;
