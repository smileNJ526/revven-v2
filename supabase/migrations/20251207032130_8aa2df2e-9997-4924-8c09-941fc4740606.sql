
-- XP Award Trigger Functions

-- Award XP when user shares a public prompt
CREATE OR REPLACE FUNCTION public.award_xp_on_prompt_shared()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.is_public = true THEN
    PERFORM award_xp(NEW.user_id, 10, 'prompt_shared', NEW.id, 'Shared a public prompt');
    PERFORM check_and_award_badges(NEW.user_id);
  END IF;
  RETURN NEW;
END;
$$;

-- Award XP when user creates a community post
CREATE OR REPLACE FUNCTION public.award_xp_on_post_created()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  PERFORM award_xp(NEW.user_id, 5, 'post_created', NEW.id, 'Created a community post');
  PERFORM check_and_award_badges(NEW.user_id);
  RETURN NEW;
END;
$$;

-- Award XP when user creates a forum thread
CREATE OR REPLACE FUNCTION public.award_xp_on_thread_created()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  PERFORM award_xp(NEW.user_id, 10, 'thread_created', NEW.id, 'Created a forum thread');
  PERFORM check_and_award_badges(NEW.user_id);
  RETURN NEW;
END;
$$;

-- Award XP when user creates a forum reply
CREATE OR REPLACE FUNCTION public.award_xp_on_reply_created()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  PERFORM award_xp(NEW.user_id, 3, 'reply_created', NEW.id, 'Posted a forum reply');
  PERFORM check_and_award_badges(NEW.user_id);
  RETURN NEW;
END;
$$;

-- Award XP when user gains a follower
CREATE OR REPLACE FUNCTION public.award_xp_on_follower_gained()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  PERFORM award_xp(NEW.following_id, 3, 'follower_gained', NEW.id, 'Gained a new follower');
  PERFORM check_and_award_badges(NEW.following_id);
  RETURN NEW;
END;
$$;

-- Award XP when user receives a rating on their prompt
CREATE OR REPLACE FUNCTION public.award_xp_on_rating_received()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_prompt_owner UUID;
BEGIN
  SELECT user_id INTO v_prompt_owner FROM prompts WHERE id = NEW.prompt_id;
  IF v_prompt_owner IS NOT NULL AND v_prompt_owner != NEW.user_id THEN
    PERFORM award_xp(v_prompt_owner, 5, 'rating_received', NEW.id, 'Received a prompt rating');
    PERFORM check_and_award_badges(v_prompt_owner);
  END IF;
  RETURN NEW;
END;
$$;

-- Award XP when user leaves a comment on a post
CREATE OR REPLACE FUNCTION public.award_xp_on_post_comment()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  PERFORM award_xp(NEW.user_id, 2, 'comment_created', NEW.id, 'Left a comment');
  PERFORM check_and_award_badges(NEW.user_id);
  RETURN NEW;
END;
$$;

-- Award XP when user leaves a comment on a prompt
CREATE OR REPLACE FUNCTION public.award_xp_on_prompt_comment()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  PERFORM award_xp(NEW.user_id, 2, 'comment_created', NEW.id, 'Left a prompt comment');
  PERFORM check_and_award_badges(NEW.user_id);
  RETURN NEW;
END;
$$;

-- Check and award badges function
CREATE OR REPLACE FUNCTION public.check_and_award_badges(p_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_badge RECORD;
  v_count INTEGER;
  v_qualifies BOOLEAN;
BEGIN
  FOR v_badge IN 
    SELECT * FROM public.badges 
    WHERE id NOT IN (SELECT badge_id FROM public.user_badges WHERE user_id = p_user_id)
    AND is_secret = false
  LOOP
    v_qualifies := false;
    
    CASE v_badge.requirement_type
      WHEN 'prompts_shared' THEN
        SELECT COUNT(*) INTO v_count FROM prompts WHERE user_id = p_user_id AND is_public = true;
        v_qualifies := v_count >= v_badge.requirement_value;
        
      WHEN 'ratings_received' THEN
        SELECT COUNT(*) INTO v_count FROM prompt_ratings r
        JOIN prompts p ON r.prompt_id = p.id WHERE p.user_id = p_user_id;
        v_qualifies := v_count >= v_badge.requirement_value;
        
      WHEN 'followers' THEN
        SELECT COUNT(*) INTO v_count FROM user_follows WHERE following_id = p_user_id;
        v_qualifies := v_count >= v_badge.requirement_value;
        
      WHEN 'following' THEN
        SELECT COUNT(*) INTO v_count FROM user_follows WHERE follower_id = p_user_id;
        v_qualifies := v_count >= v_badge.requirement_value;
        
      WHEN 'threads_created' THEN
        SELECT COUNT(*) INTO v_count FROM forum_threads WHERE user_id = p_user_id;
        v_qualifies := v_count >= v_badge.requirement_value;
        
      WHEN 'replies_created' THEN
        SELECT COUNT(*) INTO v_count FROM forum_replies WHERE user_id = p_user_id;
        v_qualifies := v_count >= v_badge.requirement_value;
        
      WHEN 'posts_created' THEN
        SELECT COUNT(*) INTO v_count FROM community_posts WHERE user_id = p_user_id;
        v_qualifies := v_count >= v_badge.requirement_value;
        
      WHEN 'streak_days' THEN
        SELECT current_streak INTO v_count FROM user_streaks WHERE user_id = p_user_id;
        v_qualifies := COALESCE(v_count, 0) >= v_badge.requirement_value;
        
      WHEN 'total_xp' THEN
        SELECT total_xp_earned INTO v_count FROM user_xp WHERE user_id = p_user_id;
        v_qualifies := COALESCE(v_count, 0) >= v_badge.requirement_value;
        
      WHEN 'level_reached' THEN
        SELECT current_level INTO v_count FROM user_xp WHERE user_id = p_user_id;
        v_qualifies := COALESCE(v_count, 1) >= v_badge.requirement_value;
        
      WHEN 'challenges_completed' THEN
        SELECT COUNT(*) INTO v_count FROM challenge_progress 
        WHERE user_id = p_user_id AND completed_at IS NOT NULL;
        v_qualifies := v_count >= v_badge.requirement_value;
        
      ELSE
        v_qualifies := false;
    END CASE;
    
    IF v_qualifies THEN
      -- Award badge
      INSERT INTO user_badges (user_id, badge_id)
      VALUES (p_user_id, v_badge.id)
      ON CONFLICT DO NOTHING;
      
      -- Award badge XP (avoid recursion by not calling check_and_award_badges again)
      INSERT INTO xp_transactions (user_id, amount, source_type, source_id, description)
      VALUES (p_user_id, v_badge.xp_reward, 'badge', v_badge.id, 'Earned badge: ' || v_badge.name);
      
      UPDATE user_xp
      SET 
        current_xp = current_xp + v_badge.xp_reward,
        total_xp_earned = total_xp_earned + v_badge.xp_reward,
        updated_at = now()
      WHERE user_id = p_user_id;
      
      -- Add to activity feed
      INSERT INTO activity_feed (user_id, event_type, event_data, is_public)
      VALUES (p_user_id, 'badge_earned', jsonb_build_object(
        'badge_name', v_badge.name,
        'badge_icon', v_badge.icon,
        'badge_rarity', v_badge.rarity,
        'xp_reward', v_badge.xp_reward
      ), true);
    END IF;
  END LOOP;
END;
$$;

-- Update user streak function
CREATE OR REPLACE FUNCTION public.update_user_streak(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_streak RECORD;
  v_today DATE := CURRENT_DATE;
  v_yesterday DATE := CURRENT_DATE - INTERVAL '1 day';
  v_streak_broken BOOLEAN := false;
  v_daily_bonus_awarded BOOLEAN := false;
  v_result JSONB;
BEGIN
  -- Get or create streak record
  SELECT * INTO v_streak FROM user_streaks WHERE user_id = p_user_id;
  
  IF v_streak IS NULL THEN
    INSERT INTO user_streaks (user_id, current_streak, longest_streak, last_activity_date)
    VALUES (p_user_id, 1, 1, v_today)
    RETURNING * INTO v_streak;
    
    -- Award daily login XP for first day
    PERFORM award_xp(p_user_id, 5, 'daily_login', NULL, 'Daily login bonus');
    v_daily_bonus_awarded := true;
  ELSE
    IF v_streak.last_activity_date = v_today THEN
      -- Already logged in today, no changes needed
      NULL;
    ELSIF v_streak.last_activity_date = v_yesterday THEN
      -- Continuing streak
      UPDATE user_streaks
      SET 
        current_streak = current_streak + 1,
        longest_streak = GREATEST(longest_streak, current_streak + 1),
        last_activity_date = v_today,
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
        last_activity_date = v_today,
        updated_at = now()
      WHERE user_id = p_user_id
      RETURNING * INTO v_streak;
      
      -- Award daily login XP even if streak broken
      PERFORM award_xp(p_user_id, 5, 'daily_login', NULL, 'Daily login bonus');
      v_daily_bonus_awarded := true;
    END IF;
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
$$;

-- Create triggers
DROP TRIGGER IF EXISTS tr_award_xp_prompt_shared ON public.prompts;
CREATE TRIGGER tr_award_xp_prompt_shared
AFTER INSERT ON public.prompts
FOR EACH ROW
EXECUTE FUNCTION award_xp_on_prompt_shared();

DROP TRIGGER IF EXISTS tr_award_xp_post_created ON public.community_posts;
CREATE TRIGGER tr_award_xp_post_created
AFTER INSERT ON public.community_posts
FOR EACH ROW
EXECUTE FUNCTION award_xp_on_post_created();

DROP TRIGGER IF EXISTS tr_award_xp_thread_created ON public.forum_threads;
CREATE TRIGGER tr_award_xp_thread_created
AFTER INSERT ON public.forum_threads
FOR EACH ROW
EXECUTE FUNCTION award_xp_on_thread_created();

DROP TRIGGER IF EXISTS tr_award_xp_reply_created ON public.forum_replies;
CREATE TRIGGER tr_award_xp_reply_created
AFTER INSERT ON public.forum_replies
FOR EACH ROW
EXECUTE FUNCTION award_xp_on_reply_created();

DROP TRIGGER IF EXISTS tr_award_xp_follower_gained ON public.user_follows;
CREATE TRIGGER tr_award_xp_follower_gained
AFTER INSERT ON public.user_follows
FOR EACH ROW
EXECUTE FUNCTION award_xp_on_follower_gained();

DROP TRIGGER IF EXISTS tr_award_xp_rating_received ON public.prompt_ratings;
CREATE TRIGGER tr_award_xp_rating_received
AFTER INSERT ON public.prompt_ratings
FOR EACH ROW
EXECUTE FUNCTION award_xp_on_rating_received();

DROP TRIGGER IF EXISTS tr_award_xp_post_comment ON public.post_comments;
CREATE TRIGGER tr_award_xp_post_comment
AFTER INSERT ON public.post_comments
FOR EACH ROW
EXECUTE FUNCTION award_xp_on_post_comment();

DROP TRIGGER IF EXISTS tr_award_xp_prompt_comment ON public.prompt_comments;
CREATE TRIGGER tr_award_xp_prompt_comment
AFTER INSERT ON public.prompt_comments
FOR EACH ROW
EXECUTE FUNCTION award_xp_on_prompt_comment();
