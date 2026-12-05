-- Create user_video_plans table for tracking video generation credits
CREATE TABLE IF NOT EXISTS public.user_video_plans (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  plan_type TEXT NOT NULL DEFAULT 'free',
  monthly_limit INTEGER NOT NULL DEFAULT 10,
  current_month_usage INTEGER NOT NULL DEFAULT 0,
  last_reset_date DATE NOT NULL DEFAULT DATE_TRUNC('month', CURRENT_DATE)::DATE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.user_video_plans ENABLE ROW LEVEL SECURITY;

-- Users can view their own video plan
CREATE POLICY "Users can view their own video plan"
  ON public.user_video_plans
  FOR SELECT
  USING (auth.uid() = user_id);

-- Admins can view all video plans
CREATE POLICY "Admins can view all video plans"
  ON public.user_video_plans
  FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'::app_role));

-- Service role can manage video plans
CREATE POLICY "Service role can manage video plans"
  ON public.user_video_plans
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_user_video_plans_user_id ON public.user_video_plans(user_id);