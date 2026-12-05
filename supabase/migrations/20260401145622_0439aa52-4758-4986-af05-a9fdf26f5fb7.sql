
-- Create authoritative video usage function
CREATE OR REPLACE FUNCTION public.get_video_usage(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_is_unlimited BOOLEAN := false;
  v_monthly_limit INTEGER := 10;
  v_gen_count INTEGER := 0;
  v_refund_count INTEGER := 0;
  v_net_usage INTEGER := 0;
  v_month_start TIMESTAMPTZ;
  v_next_reset TIMESTAMPTZ;
BEGIN
  -- Check for unlimited roles
  SELECT EXISTS(
    SELECT 1 FROM public.user_roles
    WHERE user_id = p_user_id
    AND role IN ('admin'::app_role, 'beast'::app_role)
  ) INTO v_is_unlimited;

  -- Get user plan limit
  SELECT monthly_limit INTO v_monthly_limit
  FROM public.user_video_plans
  WHERE user_id = p_user_id;
  
  v_monthly_limit := COALESCE(v_monthly_limit, 10);

  -- Calculate month boundaries in UTC
  v_month_start := DATE_TRUNC('month', NOW());
  v_next_reset := DATE_TRUNC('month', NOW()) + INTERVAL '1 month';

  -- Count generations this month
  SELECT COUNT(*) INTO v_gen_count
  FROM public.usage_logs
  WHERE user_id = p_user_id
  AND feature_type = 'video_generation'
  AND created_at >= v_month_start;

  -- Count refunds this month
  SELECT COUNT(*) INTO v_refund_count
  FROM public.usage_logs
  WHERE user_id = p_user_id
  AND feature_type = 'video_generation_refund'
  AND created_at >= v_month_start;

  v_net_usage := GREATEST(0, v_gen_count - v_refund_count);

  RETURN jsonb_build_object(
    'monthly_limit', v_monthly_limit,
    'generation_count', v_gen_count,
    'refund_count', v_refund_count,
    'net_usage', v_net_usage,
    'is_unlimited', v_is_unlimited,
    'next_reset_at', v_next_reset
  );
END;
$$;

-- Fix admin_adjust_video_credits to work with usage_logs refund system
-- Drop the broken email-based overload
DROP FUNCTION IF EXISTS public.admin_adjust_video_credits(text, integer, text);

-- Replace with working version that inserts refund logs
CREATE OR REPLACE FUNCTION public.admin_adjust_video_credits(target_user_id uuid, credit_adjustment integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Unauthorized: Admin access required';
  END IF;

  -- To give credits back, insert refund entries
  -- credit_adjustment > 0 means giving credits (insert refunds)
  -- credit_adjustment < 0 means removing credits (insert generation logs)
  IF credit_adjustment > 0 THEN
    FOR i IN 1..credit_adjustment LOOP
      INSERT INTO public.usage_logs (
        user_id, feature_type, model_used, input_tokens, output_tokens, total_tokens, estimated_cost_usd, metadata
      ) VALUES (
        target_user_id, 'video_generation_refund', 'admin_adjustment', 0, 0, 0, 0,
        jsonb_build_object('reason', 'Admin credit adjustment', 'adjusted_by', auth.uid())
      );
    END LOOP;
  ELSIF credit_adjustment < 0 THEN
    FOR i IN 1..ABS(credit_adjustment) LOOP
      INSERT INTO public.usage_logs (
        user_id, feature_type, model_used, input_tokens, output_tokens, total_tokens, estimated_cost_usd, metadata
      ) VALUES (
        target_user_id, 'video_generation', 'admin_adjustment', 0, 0, 0, 0,
        jsonb_build_object('reason', 'Admin credit deduction', 'adjusted_by', auth.uid())
      );
    END LOOP;
  END IF;
END;
$$;
