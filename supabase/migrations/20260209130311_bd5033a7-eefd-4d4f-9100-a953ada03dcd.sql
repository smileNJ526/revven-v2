
-- ===========================================
-- 1. FIX: Function Search Path Mutable - complete_elite_signup
-- ===========================================
CREATE OR REPLACE FUNCTION public.complete_elite_signup(_user_id uuid, _invite_code text, _signup_source text DEFAULT 'infinity'::text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  INSERT INTO user_roles (user_id, role)
  VALUES (_user_id, 'elite_member')
  ON CONFLICT (user_id, role) DO NOTHING;

  INSERT INTO invite_codes (code, created_by, max_uses, membership_tier, notes)
  VALUES (_invite_code, _user_id, 999999, 'elite', 'Infinity 2.0 Account - Unlimited Invites');

  UPDATE public.profiles
  SET signup_source = _signup_source
  WHERE id = _user_id;
END;
$function$;

-- ===========================================
-- 2. FIX: Drop all "Service role" RLS policies with USING(true)/WITH CHECK(true)
-- service_role bypasses RLS anyway, so these are redundant and trigger warnings
-- ===========================================
DROP POLICY IF EXISTS "Service role can manage activity" ON public.activity_feed;
DROP POLICY IF EXISTS "Service role can manage progress" ON public.challenge_progress;
DROP POLICY IF EXISTS "Service role can update coloring book projects" ON public.coloring_book_projects;
DROP POLICY IF EXISTS "Service role can update emails" ON public.competitor_emails;
DROP POLICY IF EXISTS "Service role can manage funnel pages" ON public.competitor_funnel_pages;
DROP POLICY IF EXISTS "Service role can update optin page analysis" ON public.competitor_optin_page_analysis;
DROP POLICY IF EXISTS "Service role can update comparisons" ON public.email_comparisons;
DROP POLICY IF EXISTS "Service role can manage form submissions" ON public.form_submissions;
DROP POLICY IF EXISTS "Service role can insert brand_voice_responses" ON public.brand_voice_responses;
DROP POLICY IF EXISTS "Service role can insert brand_voices" ON public.brand_voices;
DROP POLICY IF EXISTS "Service role can insert campaign_emails" ON public.campaign_emails;
DROP POLICY IF EXISTS "Service role can insert campaigns" ON public.campaigns;
DROP POLICY IF EXISTS "Service role can insert chat_memory" ON public.chat_memory;
DROP POLICY IF EXISTS "Service role can insert coloring book projects" ON public.coloring_book_projects;
DROP POLICY IF EXISTS "Service role can insert community_libraries" ON public.community_libraries;
DROP POLICY IF EXISTS "Service role can insert analysis" ON public.competitor_email_analysis;
DROP POLICY IF EXISTS "Service role can insert emails" ON public.competitor_emails;
DROP POLICY IF EXISTS "Service role can insert competitor_funnel_pages" ON public.competitor_funnel_pages;
DROP POLICY IF EXISTS "Service role can insert optin page analysis" ON public.competitor_optin_page_analysis;
DROP POLICY IF EXISTS "Service role can insert competitors" ON public.competitors;
DROP POLICY IF EXISTS "Service role can insert content_calendars" ON public.content_calendars;
DROP POLICY IF EXISTS "Service role can insert conversations" ON public.conversations;
DROP POLICY IF EXISTS "Service role can insert custom_categories" ON public.custom_categories;
DROP POLICY IF EXISTS "Service role can insert ebook_projects" ON public.ebook_projects;
DROP POLICY IF EXISTS "Service role can insert comparisons" ON public.email_comparisons;
DROP POLICY IF EXISTS "Service role can insert email_projects" ON public.email_projects;
DROP POLICY IF EXISTS "Service role can insert email_sequences" ON public.email_sequences;
DROP POLICY IF EXISTS "Service role can insert frameworks" ON public.frameworks;
DROP POLICY IF EXISTS "Service role can insert gamma_generations" ON public.gamma_generations;
DROP POLICY IF EXISTS "Service role can insert sync logs" ON public.ghl_sync_logs;
DROP POLICY IF EXISTS "Service role can insert hire_postings" ON public.hire_postings;
DROP POLICY IF EXISTS "Service role can insert image_packs" ON public.image_packs;
DROP POLICY IF EXISTS "Service role can insert image_tags" ON public.image_tags;
DROP POLICY IF EXISTS "Service role can insert tracking" ON public.improvement_tracking;
DROP POLICY IF EXISTS "Service role can insert invite_code_usage" ON public.invite_code_usage;
DROP POLICY IF EXISTS "Service role can insert invite_codes" ON public.invite_codes;

-- ===========================================
-- 3. FIX: Direct Messages - add DELETE policy
-- ===========================================
DROP POLICY IF EXISTS "Users can delete own messages" ON public.direct_messages;
CREATE POLICY "Users can delete own messages"
ON public.direct_messages
FOR DELETE
USING (auth.uid() = sender_id);
