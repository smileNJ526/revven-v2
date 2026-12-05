
-- 1. Lock down old_users table: deny all access for anon and authenticated roles
-- The existing "Service role can manage old_users" policy already handles admin access
DROP POLICY IF EXISTS "Service role can manage old_users" ON public.old_users;

-- Recreate service role policy explicitly for service_role only
CREATE POLICY "Service role only access"
  ON public.old_users FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Explicitly deny anon and authenticated users
CREATE POLICY "Deny anon access"
  ON public.old_users FOR SELECT
  TO anon
  USING (false);

CREATE POLICY "Deny authenticated access"
  ON public.old_users FOR SELECT
  TO authenticated
  USING (false);

-- 2. Create a secure view for form_submissions that hides sensitive PII
-- Users can still see submissions but email/phone are masked
CREATE OR REPLACE VIEW public.form_submissions_safe
WITH (security_invoker = on) AS
  SELECT 
    id,
    landing_page_id,
    lead_magnet_id,
    sequence_id,
    -- Mask email: show first 2 chars + domain
    CASE 
      WHEN email IS NOT NULL THEN 
        LEFT(email, 2) || '***@' || SPLIT_PART(email, '@', 2)
      ELSE NULL
    END as email_masked,
    first_name,
    last_name,
    company,
    -- Completely hide phone and IP
    CASE WHEN phone IS NOT NULL THEN '***-****' ELSE NULL END as phone_masked,
    opted_in_marketing,
    utm_source,
    utm_medium,
    utm_campaign,
    referrer,
    added_to_sequence,
    lead_magnet_sent,
    lead_magnet_sent_at,
    created_at
  FROM public.form_submissions;

-- 3. Tighten user_comparison_settings: add DELETE policy so users can clean up
CREATE POLICY "Users can delete their own settings"
  ON public.user_comparison_settings FOR DELETE
  USING (auth.uid() = user_id);
