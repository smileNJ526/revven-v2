-- Add columns to track actual completion status
ALTER TABLE public.gamma_generations 
ADD COLUMN IF NOT EXISTS final_status TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ DEFAULT NULL,
ADD COLUMN IF NOT EXISTS download_url TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS storage_path TEXT DEFAULT NULL;

-- Update the check_gamma_quota function to only count completed generations
CREATE OR REPLACE FUNCTION public.check_gamma_quota(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_limit integer := 10; -- default limit
  v_used integer := 0;
  v_plan_type text := 'free';
BEGIN
  -- Get user's plan limit if they have one
  SELECT monthly_limit, plan_type INTO v_limit, v_plan_type
  FROM user_gamma_plans
  WHERE user_id = p_user_id;

  -- If no plan found, check profile for elite/beast status
  IF v_limit IS NULL THEN
    SELECT 
      CASE 
        WHEN is_elite THEN 50
        WHEN is_beast THEN 100
        ELSE 10
      END,
      CASE 
        WHEN is_beast THEN 'beast'
        WHEN is_elite THEN 'elite'
        ELSE 'free'
      END
    INTO v_limit, v_plan_type
    FROM profiles
    WHERE id = p_user_id;
    
    IF v_limit IS NULL THEN
      v_limit := 10;
      v_plan_type := 'free';
    END IF;
  END IF;

  -- Count only COMPLETED generations this month (not just started)
  SELECT COUNT(*) INTO v_used
  FROM gamma_generations
  WHERE user_id = p_user_id
    AND created_at >= date_trunc('month', now())
    AND (final_status = 'completed' OR (final_status IS NULL AND success = true));

  RETURN jsonb_build_object(
    'used', v_used,
    'limit', v_limit,
    'remaining', GREATEST(0, v_limit - v_used),
    'exceeded', v_used >= v_limit,
    'plan_type', v_plan_type
  );
END;
$$;