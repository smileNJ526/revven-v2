-- Function to manually adjust user video credits (admin only)
CREATE OR REPLACE FUNCTION public.admin_adjust_video_credits(
  target_user_id uuid,
  credit_adjustment integer
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  -- Check if caller is admin
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Unauthorized: Admin access required';
  END IF;

  -- Adjust the user's current month usage (can go negative to give credits)
  UPDATE public.user_video_plans
  SET 
    current_month_usage = GREATEST(0, current_month_usage + credit_adjustment),
    updated_at = now()
  WHERE user_id = target_user_id;

  -- If no plan exists, create one with adjusted credits
  IF NOT FOUND THEN
    INSERT INTO public.user_video_plans (
      user_id,
      plan_type,
      monthly_limit,
      current_month_usage,
      last_reset_date
    ) VALUES (
      target_user_id,
      'free',
      10,
      GREATEST(0, credit_adjustment),
      DATE_TRUNC('month', CURRENT_DATE)::DATE
    );
  END IF;
END;
$$;