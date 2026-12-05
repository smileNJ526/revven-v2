-- Create user_subscriptions table
CREATE TABLE public.user_subscriptions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  subscription_tier TEXT NOT NULL,
  subscription_source TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT UNIQUE,
  stripe_price_id TEXT,
  current_period_start TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  cancel_at_period_end BOOLEAN DEFAULT false,
  canceled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create unique constraint for upsert
CREATE UNIQUE INDEX idx_user_subscriptions_user_status ON public.user_subscriptions (user_id, status) WHERE status = 'active';

-- Enable RLS
ALTER TABLE public.user_subscriptions ENABLE ROW LEVEL SECURITY;

-- Users can view their own subscriptions
CREATE POLICY "Users can view their own subscriptions"
  ON public.user_subscriptions FOR SELECT
  USING (auth.uid() = user_id);

-- Only service role can insert/update/delete (via webhook)
-- No INSERT/UPDATE/DELETE policies for regular users

-- Updated at trigger
CREATE TRIGGER update_user_subscriptions_updated_at
  BEFORE UPDATE ON public.user_subscriptions
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Function to sync subscription tier to user roles
CREATE OR REPLACE FUNCTION public.sync_subscription_to_role(p_user_id UUID, p_tier TEXT, p_action TEXT)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role app_role;
BEGIN
  -- Map tier to role
  IF p_tier = 'beast' THEN
    v_role := 'beast'::app_role;
  ELSIF p_tier = 'elite' THEN
    v_role := 'elite_member'::app_role;
  ELSE
    v_role := 'user'::app_role;
  END IF;

  IF p_action = 'grant' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (p_user_id, v_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  ELSIF p_action = 'revoke' THEN
    DELETE FROM public.user_roles
    WHERE user_id = p_user_id AND role = v_role;
  END IF;
END;
$$;

-- Function to reset monthly token allocation (placeholder - extend as needed)
CREATE OR REPLACE FUNCTION public.reset_monthly_token_allocation(p_user_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Reset gamma plan usage for the new billing period
  UPDATE public.user_gamma_plans
  SET current_month_usage = 0,
      updated_at = now()
  WHERE user_id = p_user_id;
END;
$$;