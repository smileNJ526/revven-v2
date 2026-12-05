CREATE TABLE public.subscription_plans (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tier text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  monthly_price_cents integer NOT NULL,
  yearly_price_cents integer,
  stripe_monthly_price_id text,
  stripe_yearly_price_id text,
  features jsonb NOT NULL DEFAULT '[]'::jsonb,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT ON public.subscription_plans TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.subscription_plans TO authenticated;
GRANT ALL ON public.subscription_plans TO service_role;

ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active plans"
  ON public.subscription_plans FOR SELECT
  USING (is_active = true);

CREATE POLICY "Admins can view all plans"
  ON public.subscription_plans FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can insert plans"
  ON public.subscription_plans FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update plans"
  ON public.subscription_plans FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete plans"
  ON public.subscription_plans FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER update_subscription_plans_updated_at
  BEFORE UPDATE ON public.subscription_plans
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO public.subscription_plans
  (tier, name, description, monthly_price_cents, yearly_price_cents, stripe_monthly_price_id, stripe_yearly_price_id, features, sort_order)
VALUES
  (
    'elite',
    'Elite',
    'Full access to the Revven AI creation suite.',
    9700,
    97000,
    'price_1TyXvCEvfE66oGGAcD4bR6hM',
    'price_1TyXvrEvfE66oGGA1Dnve6mc',
    '["Image generation, editing and morphing","Logo and book cover generators","AI tools chat with knowledge bases","Web scraper and competitor intelligence","Unlimited presentations","Ebook and coloring book generators"]'::jsonb,
    1
  ),
  (
    'beast',
    'Beast',
    'Everything in Elite, plus unlimited video.',
    29700,
    297000,
    'price_1TyXwLEvfE66oGGANLTfCiwY',
    'price_1TyXwkEvfE66oGGA2fOIGQjR',
    '["Everything in Elite","Unlimited video generation","AI avatar videos","Music studio access","Unlimited usage across every tool","Priority support"]'::jsonb,
    2
  );