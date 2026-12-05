-- Fix the update_user_streak function to properly handle existing streak records
CREATE OR REPLACE FUNCTION public.update_user_streak(p_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_streak RECORD;
  v_today DATE := CURRENT_DATE;
  v_yesterday DATE := CURRENT_DATE - INTERVAL '1 day';
  v_streak_broken BOOLEAN := false;
  v_daily_bonus_awarded BOOLEAN := false;
  v_result JSONB;
BEGIN
  -- Get or create streak record using UPSERT pattern
  INSERT INTO user_streaks (user_id, current_streak, longest_streak, last_active_date)
  VALUES (p_user_id, 1, 1, v_today)
  ON CONFLICT (user_id) DO UPDATE SET user_id = user_streaks.user_id -- no-op to return existing row
  RETURNING * INTO v_streak;
  
  -- Check if this is a brand new record (just created today)
  IF v_streak.last_active_date = v_today AND v_streak.current_streak = 1 AND v_streak.created_at = v_streak.updated_at THEN
    -- New user, already set to 1 day streak
    PERFORM award_xp(p_user_id, 5, 'daily_login', NULL, 'Daily login bonus');
    v_daily_bonus_awarded := true;
  ELSIF v_streak.last_active_date = v_today THEN
    -- Already logged in today, no changes needed
    NULL;
  ELSIF v_streak.last_active_date = v_yesterday THEN
    -- Continuing streak
    UPDATE user_streaks
    SET 
      current_streak = current_streak + 1,
      longest_streak = GREATEST(longest_streak, current_streak + 1),
      last_active_date = v_today,
      updated_at = now()
    WHERE user_id = p_user_id
    RETURNING * INTO v_streak;
    
    -- Award daily login XP
    PERFORM award_xp(p_user_id, 5, 'daily_login', NULL, 'Daily login bonus');
    v_daily_bonus_awarded := true;
  ELSE
    -- Streak broken
    v_streak_broken := true;
    UPDATE user_streaks
    SET 
      current_streak = 1,
      last_active_date = v_today,
      updated_at = now()
    WHERE user_id = p_user_id
    RETURNING * INTO v_streak;
    
    -- Award daily login XP even if streak broken
    PERFORM award_xp(p_user_id, 5, 'daily_login', NULL, 'Daily login bonus');
    v_daily_bonus_awarded := true;
  END IF;
  
  -- Check for streak badges
  PERFORM check_and_award_badges(p_user_id);
  
  v_result := jsonb_build_object(
    'current_streak', v_streak.current_streak,
    'longest_streak', v_streak.longest_streak,
    'streak_broken', v_streak_broken,
    'daily_bonus_awarded', v_daily_bonus_awarded
  );
  
  RETURN v_result;
END;
$function$;