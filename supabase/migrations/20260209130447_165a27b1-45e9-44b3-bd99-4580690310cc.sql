
-- Drop remaining service role always-true policies
DROP POLICY IF EXISTS "Service role can manage video plans" ON public.user_video_plans;
DROP POLICY IF EXISTS "Service role can manage XP" ON public.user_xp;
DROP POLICY IF EXISTS "Service role can manage XP transactions" ON public.xp_transactions;

-- Waitlist "Anyone can join" is intentionally public INSERT - scope it properly
DROP POLICY IF EXISTS "Anyone can join waitlist" ON public.waitlist;
CREATE POLICY "Anyone can join waitlist" ON public.waitlist
FOR INSERT TO anon, authenticated
WITH CHECK (true);
