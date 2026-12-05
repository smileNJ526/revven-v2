
-- Tighten RLS: remove client-side mutations of XP/streaks, restrict public reads.

-- user_streaks
DROP POLICY IF EXISTS "Users can insert own streak" ON public.user_streaks;
DROP POLICY IF EXISTS "Users can update own streak" ON public.user_streaks;

-- user_xp
DROP POLICY IF EXISTS "Users can insert own XP" ON public.user_xp;
DROP POLICY IF EXISTS "Users can update own XP" ON public.user_xp;

-- activity_feed: restrict to authenticated readers
DROP POLICY IF EXISTS "Anyone can view public activity" ON public.activity_feed;
CREATE POLICY "Authenticated can view public activity"
  ON public.activity_feed FOR SELECT
  TO authenticated
  USING (is_public = true);

-- challenges: authenticated-only
DROP POLICY IF EXISTS "Anyone can view active challenges" ON public.challenges;
CREATE POLICY "Authenticated can view active challenges"
  ON public.challenges FOR SELECT
  TO authenticated
  USING (is_active = true);

-- morph_styles: authenticated-only (prompts are IP)
DROP POLICY IF EXISTS "Anyone can view active styles" ON public.morph_styles;
CREATE POLICY "Authenticated can view active styles"
  ON public.morph_styles FOR SELECT
  TO authenticated
  USING (is_active = true);

-- Drop anon SELECT grants where present (safe to run even if not granted)
REVOKE SELECT ON public.activity_feed FROM anon;
REVOKE SELECT ON public.challenges FROM anon;
REVOKE SELECT ON public.morph_styles FROM anon;
