-- Revs (Revven Agent) tagging + challenge progress support.
--
-- 1) usage_logs currently has NO insert policy for signed-in users (the old
--    permissive service-role policy was dropped on 2026-02-09), so the app's
--    client-side inserts (Revs chat tagging) silently fail. Allow users to
--    insert their OWN rows only.
DROP POLICY IF EXISTS "Users can insert own usage logs" ON public.usage_logs;
CREATE POLICY "Users can insert own usage logs"
ON public.usage_logs
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- 2) Atomic challenge progress increment + exactly-once XP award.
--    Replaces the race-prone client-side read/compute/upsert flow: the row
--    lock on UPDATE guarantees only one caller flips completed_at, so XP can
--    never be double-awarded. Also enforces the full active window
--    (starts_at <= now <= ends_at) server-side.
CREATE OR REPLACE FUNCTION public.increment_challenge_progress(p_challenge_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_challenge challenges%ROWTYPE;
  v_progress challenge_progress%ROWTYPE;
  v_completed boolean := false;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT * INTO v_challenge
  FROM challenges
  WHERE id = p_challenge_id
    AND is_active
    AND starts_at <= now()
    AND ends_at >= now();
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'challenge_inactive');
  END IF;

  INSERT INTO challenge_progress (user_id, challenge_id, current_value)
  VALUES (v_user, p_challenge_id, 1)
  ON CONFLICT (user_id, challenge_id)
  DO UPDATE SET
    current_value = challenge_progress.current_value + 1,
    updated_at = now()
  WHERE challenge_progress.completed_at IS NULL
  RETURNING * INTO v_progress;

  -- Conflict row already completed: nothing to do.
  IF v_progress.id IS NULL THEN
    RETURN jsonb_build_object('ok', true, 'already_completed', true);
  END IF;

  IF v_progress.completed_at IS NULL
     AND v_progress.current_value >= v_challenge.target_value THEN
    UPDATE challenge_progress
    SET completed_at = now()
    WHERE id = v_progress.id AND completed_at IS NULL;
    IF FOUND THEN
      v_completed := true;
      PERFORM award_xp(
        v_user,
        v_challenge.xp_reward,
        'challenge',
        v_challenge.id,
        'Challenge completed: ' || v_challenge.title
      );
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'completed', v_completed,
    'current_value', v_progress.current_value,
    'target_value', v_challenge.target_value,
    'xp_reward', CASE WHEN v_completed THEN v_challenge.xp_reward ELSE 0 END,
    'title', v_challenge.title
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.increment_challenge_progress(uuid) TO authenticated;
