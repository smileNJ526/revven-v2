-- Video credit top-up: durable purchased-credit balance, purchase ledger,
-- and the RPCs the Top Up page + generation functions rely on.
--
-- Model: user_video_plans.monthly_limit is the recurring monthly allowance
-- (counted via usage_logs, resets each calendar month). user_video_plans.video_credits
-- is a DURABLE balance of purchased credits that never expires and is only spent
-- once the monthly allowance is exhausted.

-- 1. Ensure the purchased-credit balance column has a sane default.
ALTER TABLE public.user_video_plans
  ALTER COLUMN video_credits SET DEFAULT 0;

UPDATE public.user_video_plans
  SET video_credits = 0
  WHERE video_credits IS NULL;

-- 2. Purchase ledger — application table (NOT the stripe schema). Doubles as the
--    idempotency guard for the webhook: id = Stripe Checkout Session id (PK).
CREATE TABLE IF NOT EXISTS public.credit_purchases (
  id text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  credits integer NOT NULL,
  amount_total integer,
  currency text,
  status text NOT NULL DEFAULT 'completed',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.credit_purchases ENABLE ROW LEVEL SECURITY;

-- Users may read their own purchase history. Inserts happen only via the webhook
-- (service role), which bypasses RLS — so there is intentionally no INSERT policy.
DROP POLICY IF EXISTS "Users read own credit purchases" ON public.credit_purchases;
CREATE POLICY "Users read own credit purchases"
  ON public.credit_purchases FOR SELECT
  USING (auth.uid() = user_id);

-- 3. Grant purchased credits (called by the Stripe webhook via service role).
CREATE OR REPLACE FUNCTION public.grant_video_credits(p_user_id uuid, p_credits integer)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_new integer;
BEGIN
  IF p_credits IS NULL OR p_credits <= 0 THEN
    RAISE EXCEPTION 'p_credits must be a positive integer';
  END IF;

  INSERT INTO public.user_video_plans (user_id, video_credits)
  VALUES (p_user_id, p_credits)
  ON CONFLICT (user_id) DO UPDATE
    SET video_credits = COALESCE(public.user_video_plans.video_credits, 0) + EXCLUDED.video_credits,
        updated_at = now()
  RETURNING video_credits INTO v_new;

  RETURN v_new;
END;
$$;

-- 4. Atomically consume one purchased credit if the balance allows. Returns TRUE
--    only when a credit was actually decremented (guards against races).
CREATE OR REPLACE FUNCTION public.consume_video_credit(p_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_rows integer;
BEGIN
  UPDATE public.user_video_plans
    SET video_credits = video_credits - 1,
        updated_at = now()
  WHERE user_id = p_user_id
    AND COALESCE(video_credits, 0) > 0;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RETURN v_rows > 0;
END;
$$;

-- 5. Authenticated self-read for the Top Up page. Uses auth.uid() (no user id
--    argument) so a caller can only ever read their own balance.
CREATE OR REPLACE FUNCTION public.get_my_video_credits()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_unlimited boolean := false;
  v_limit integer;
  v_purchased integer;
  v_gen integer := 0;
  v_refund integer := 0;
  v_net integer := 0;
  v_month_start timestamptz := date_trunc('month', now());
  v_next_reset timestamptz := date_trunc('month', now()) + interval '1 month';
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT EXISTS(
    SELECT 1 FROM public.user_roles
    WHERE user_id = v_uid
      AND role IN ('admin'::app_role, 'beast'::app_role)
  ) INTO v_unlimited;

  SELECT monthly_limit, video_credits
    INTO v_limit, v_purchased
  FROM public.user_video_plans
  WHERE user_id = v_uid;

  v_limit := COALESCE(v_limit, 10);
  v_purchased := COALESCE(v_purchased, 0);

  SELECT COUNT(*) INTO v_gen
  FROM public.usage_logs
  WHERE user_id = v_uid
    AND feature_type = 'video_generation'
    AND created_at >= v_month_start;

  SELECT COUNT(*) INTO v_refund
  FROM public.usage_logs
  WHERE user_id = v_uid
    AND feature_type = 'video_generation_refund'
    AND created_at >= v_month_start;

  v_net := GREATEST(0, v_gen - v_refund);

  RETURN jsonb_build_object(
    'is_unlimited', v_unlimited,
    'monthly_limit', v_limit,
    'monthly_used', LEAST(v_net, v_limit),
    'monthly_remaining', GREATEST(0, v_limit - v_net),
    'purchased_credits', v_purchased,
    'next_reset_at', v_next_reset
  );
END;
$$;

-- 5b. Atomic "record purchase + grant credits" for the webhook. Runs in a single
--     transaction: if the grant fails, the ledger insert rolls back too, so
--     Stripe's at-least-once retry re-runs the whole thing (no permanent under-grant).
--     Returns TRUE when this call performed the grant, FALSE when the session was
--     already processed (duplicate delivery).
CREATE OR REPLACE FUNCTION public.record_credit_purchase_and_grant(
  p_session_id text,
  p_user_id uuid,
  p_credits integer,
  p_amount integer,
  p_currency text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_inserted integer;
BEGIN
  IF p_credits IS NULL OR p_credits <= 0 THEN
    RAISE EXCEPTION 'p_credits must be a positive integer';
  END IF;

  INSERT INTO public.credit_purchases (id, user_id, credits, amount_total, currency, status)
  VALUES (p_session_id, p_user_id, p_credits, p_amount, p_currency, 'completed')
  ON CONFLICT (id) DO NOTHING;

  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  IF v_inserted = 0 THEN
    -- Already processed by an earlier delivery.
    RETURN false;
  END IF;

  -- Same transaction as the insert above: a failure here rolls both back.
  PERFORM public.grant_video_credits(p_user_id, p_credits);
  RETURN true;
END;
$$;

-- 6. Permissions. grant/consume are service-role only (webhook + generation
--    functions run with the service role). get_my_video_credits is for signed-in users.
REVOKE ALL ON FUNCTION public.grant_video_credits(uuid, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.consume_video_credit(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.record_credit_purchase_and_grant(text, uuid, integer, integer, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.grant_video_credits(uuid, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.consume_video_credit(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.record_credit_purchase_and_grant(text, uuid, integer, integer, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_my_video_credits() TO authenticated, service_role;
