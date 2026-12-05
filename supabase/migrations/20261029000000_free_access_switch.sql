-- Subscription switch: pause paid plans and give every member full access,
-- without removing any billing code or data.
--
-- While subscriptions are OFF, every member holds the `beast` role (the top
-- plan). Each grant made by this switch is recorded in `free_access_grants`,
-- so turning subscriptions back ON removes exactly those grants and leaves
-- real paid roles and admins untouched. Every plan check in the app (RLS
-- policies, SQL functions, edge functions, the client) reads `user_roles`, so
-- none of them needed changing.
--
--   Pause plans, everyone gets full access:  SELECT public.set_subscriptions_enabled(false);
--   Turn paid plans back on:                 SELECT public.set_subscriptions_enabled(true);
--
-- Run either from the SQL editor (or as an admin via RPC). The client and the
-- checkout edge functions read the same switch through subscriptions_enabled().

CREATE TABLE IF NOT EXISTS public.app_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- No policies: read via subscriptions_enabled(), write via set_subscriptions_enabled().
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.free_access_grants (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  granted_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.free_access_grants ENABLE ROW LEVEL SECURITY;

-- Defaults to TRUE (normal paid plans) when the switch has never been set.
CREATE OR REPLACE FUNCTION public.subscriptions_enabled()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT (value #>> '{}')::boolean FROM public.app_settings WHERE key = 'subscriptions_enabled'),
    true
  )
$$;
GRANT EXECUTE ON FUNCTION public.subscriptions_enabled() TO anon, authenticated;

-- Gives one member the top plan. No-op when they already hold it (for example
-- a paying Beast subscriber), so their real role is never recorded as a grant.
CREATE OR REPLACE FUNCTION public.grant_free_access(_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = 'beast'::app_role
  ) THEN
    RETURN;
  END IF;

  INSERT INTO public.user_roles (user_id, role) VALUES (_user_id, 'beast'::app_role);
  INSERT INTO public.free_access_grants (user_id) VALUES (_user_id)
  ON CONFLICT (user_id) DO NOTHING;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.grant_free_access(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.set_subscriptions_enabled(p_enabled boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- auth.uid() is NULL from the SQL editor / migrations; API callers must be admins.
  IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Only admins can change the subscription switch';
  END IF;

  -- Write the setting first: when turning plans back on, keep_free_access()
  -- must already see subscriptions as enabled so it doesn't re-grant.
  INSERT INTO public.app_settings (key, value, updated_at)
  VALUES ('subscriptions_enabled', to_jsonb(p_enabled), now())
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now();

  IF p_enabled THEN
    DELETE FROM public.user_roles ur
    USING public.free_access_grants g
    WHERE ur.user_id = g.user_id AND ur.role = 'beast'::app_role;
    DELETE FROM public.free_access_grants WHERE true;
  ELSE
    PERFORM public.grant_free_access(u.id) FROM auth.users u;
  END IF;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.set_subscriptions_enabled(boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_subscriptions_enabled(boolean) TO authenticated;

-- New members get full access while plans are paused. Runs on the profile row
-- (created by handle_new_user) so the role-grant side effects, like the
-- default knowledge base, find the profile already in place. UPDATE OF id
-- covers handle_new_user's orphaned-profile relink path.
CREATE OR REPLACE FUNCTION public.grant_free_access_on_signup()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.subscriptions_enabled() THEN
    PERFORM public.grant_free_access(NEW.id);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS grant_free_access_on_signup ON public.profiles;
CREATE TRIGGER grant_free_access_on_signup
  AFTER INSERT OR UPDATE OF id ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.grant_free_access_on_signup();

-- While plans are paused, losing `beast` (an old subscription ending through
-- the Stripe webhook, or an admin downgrade) must not lock a member out.
-- Skipped when the user itself is being deleted.
CREATE OR REPLACE FUNCTION public.keep_free_access()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.role = 'beast'::app_role
     AND NOT public.subscriptions_enabled()
     AND EXISTS (SELECT 1 FROM auth.users WHERE id = OLD.user_id) THEN
    PERFORM public.grant_free_access(OLD.user_id);
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS keep_free_access ON public.user_roles;
CREATE TRIGGER keep_free_access
  AFTER DELETE ON public.user_roles
  FOR EACH ROW
  EXECUTE FUNCTION public.keep_free_access();

-- Pause paid plans now: every existing member gets full access.
SELECT public.set_subscriptions_enabled(false);
