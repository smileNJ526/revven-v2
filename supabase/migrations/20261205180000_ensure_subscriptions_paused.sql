-- Ensure paid plans stay paused: every member keeps full (beast) access.
-- Also flips the unset default to free so fresh environments start open.
-- Safe to re-run; set_subscriptions_enabled(false) re-grants any missing free
-- access and leaves real paid beast roles / admins untouched.

CREATE OR REPLACE FUNCTION public.subscriptions_enabled()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT (value #>> '{}')::boolean FROM public.app_settings WHERE key = 'subscriptions_enabled'),
    false
  )
$$;

SELECT public.set_subscriptions_enabled(false);
