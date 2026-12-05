-- Create gamma_generations table
CREATE TABLE public.gamma_generations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  format VARCHAR NOT NULL,
  text_mode VARCHAR NOT NULL,
  num_cards INTEGER NOT NULL,
  input_text_length INTEGER NOT NULL,
  image_source VARCHAR,
  export_format VARCHAR,
  gamma_response_id VARCHAR,
  response_data JSONB,
  success BOOLEAN NOT NULL DEFAULT false,
  error_message TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create user_gamma_plans table
CREATE TABLE public.user_gamma_plans (
  user_id UUID NOT NULL PRIMARY KEY,
  plan_type VARCHAR NOT NULL DEFAULT 'free',
  monthly_limit INTEGER NOT NULL DEFAULT 10,
  current_month_usage INTEGER NOT NULL DEFAULT 0,
  last_reset_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.gamma_generations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_gamma_plans ENABLE ROW LEVEL SECURITY;

-- RLS Policies for gamma_generations
CREATE POLICY "Users can view their own generations"
  ON public.gamma_generations
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own generations"
  ON public.gamma_generations
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- RLS Policies for user_gamma_plans
CREATE POLICY "Users can view their own plan"
  ON public.user_gamma_plans
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own plan"
  ON public.user_gamma_plans
  FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own plan"
  ON public.user_gamma_plans
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Function to check gamma quota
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
  
  -- Get or create user plan
  SELECT * INTO v_plan
  FROM user_gamma_plans
  WHERE user_id = p_user_id;
  
  IF NOT FOUND THEN
    INSERT INTO user_gamma_plans (user_id, plan_type, monthly_limit, current_month_usage, last_reset_date)
    VALUES (p_user_id, 'free', 10, 0, v_current_month_start)
    RETURNING * INTO v_plan;
  END IF;
  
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

-- Trigger to increment usage after successful generation
CREATE OR REPLACE FUNCTION public.update_gamma_usage()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.success = true THEN
    UPDATE user_gamma_plans
    SET current_month_usage = current_month_usage + 1,
        updated_at = now()
    WHERE user_id = NEW.user_id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER gamma_usage_trigger
AFTER INSERT ON public.gamma_generations
FOR EACH ROW
EXECUTE FUNCTION public.update_gamma_usage();