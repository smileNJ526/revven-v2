-- All custom functions in public schema (extension-owned functions excluded)

CREATE OR REPLACE FUNCTION public.add_owner_as_member()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.workspace_members (workspace_id, user_id, role)
  VALUES (NEW.id, NEW.owner_id, 'owner');
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_adjust_video_credits(target_user_id uuid, credit_adjustment integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Unauthorized: Admin access required';
  END IF;

  -- To give credits back, insert refund entries
  -- credit_adjustment > 0 means giving credits (insert refunds)
  -- credit_adjustment < 0 means removing credits (insert generation logs)
  IF credit_adjustment > 0 THEN
    FOR i IN 1..credit_adjustment LOOP
      INSERT INTO public.usage_logs (
        user_id, feature_type, model_used, input_tokens, output_tokens, total_tokens, estimated_cost_usd, metadata
      ) VALUES (
        target_user_id, 'video_generation_refund', 'admin_adjustment', 0, 0, 0, 0,
        jsonb_build_object('reason', 'Admin credit adjustment', 'adjusted_by', auth.uid())
      );
    END LOOP;
  ELSIF credit_adjustment < 0 THEN
    FOR i IN 1..ABS(credit_adjustment) LOOP
      INSERT INTO public.usage_logs (
        user_id, feature_type, model_used, input_tokens, output_tokens, total_tokens, estimated_cost_usd, metadata
      ) VALUES (
        target_user_id, 'video_generation', 'admin_adjustment', 0, 0, 0, 0,
        jsonb_build_object('reason', 'Admin credit deduction', 'adjusted_by', auth.uid())
      );
    END LOOP;
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_delete_user(target_user_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Verify caller is admin
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Unauthorized: Admin access required';
  END IF;
  
  -- Prevent self-deletion
  IF target_user_id = auth.uid() THEN
    RAISE EXCEPTION 'Cannot delete your own admin account';
  END IF;

  -- Delete user from auth.users (cascades to related tables)
  DELETE FROM auth.users WHERE id = target_user_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.auto_create_kb_on_role_grant()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Only for elite_member or beast roles
  IF NEW.role IN ('elite_member'::app_role, 'beast'::app_role) THEN
    PERFORM public.create_default_kb_for_user(NEW.user_id);
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.award_xp(p_user_id uuid, p_amount integer, p_source_type text, p_source_id uuid DEFAULT NULL::uuid, p_description text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_streak_multiplier DECIMAL(3,2) := 1.0;
  v_final_amount INTEGER;
  v_old_level INTEGER;
  v_new_level INTEGER;
  v_old_xp INTEGER;
  v_new_xp INTEGER;
  v_result JSONB;
BEGIN
  -- Get streak multiplier
  SELECT 
    CASE 
      WHEN current_streak >= 30 THEN 2.0
      WHEN current_streak >= 14 THEN 1.5
      WHEN current_streak >= 7 THEN 1.25
      WHEN current_streak >= 3 THEN 1.1
      ELSE 1.0
    END INTO v_streak_multiplier
  FROM public.user_streaks
  WHERE user_id = p_user_id;
  
  IF v_streak_multiplier IS NULL THEN
    v_streak_multiplier := 1.0;
  END IF;
  
  v_final_amount := FLOOR(p_amount * v_streak_multiplier);
  
  -- Get current XP and level
  SELECT current_xp, current_level INTO v_old_xp, v_old_level
  FROM public.user_xp
  WHERE user_id = p_user_id;
  
  -- Create user_xp record if doesn't exist
  IF v_old_xp IS NULL THEN
    INSERT INTO public.user_xp (user_id, current_xp, current_level, total_xp_earned, rank_name)
    VALUES (p_user_id, 0, 1, 0, 'Novice');
    v_old_xp := 0;
    v_old_level := 1;
  END IF;
  
  v_new_xp := v_old_xp + v_final_amount;
  v_new_level := public.calculate_level_from_xp(v_new_xp);
  
  -- Update user XP
  UPDATE public.user_xp
  SET 
    current_xp = v_new_xp,
    current_level = v_new_level,
    total_xp_earned = total_xp_earned + v_final_amount,
    rank_name = public.get_rank_name(v_new_level),
    updated_at = now()
  WHERE user_id = p_user_id;
  
  -- Log transaction
  INSERT INTO public.xp_transactions (user_id, amount, source_type, source_id, multiplier, description)
  VALUES (p_user_id, v_final_amount, p_source_type, p_source_id, v_streak_multiplier, p_description);
  
  -- Record level up in activity feed if leveled up
  IF v_new_level > v_old_level THEN
    INSERT INTO public.activity_feed (user_id, event_type, event_data, is_public)
    VALUES (
      p_user_id,
      'level_up',
      jsonb_build_object(
        'old_level', v_old_level,
        'new_level', v_new_level,
        'rank_name', public.get_rank_name(v_new_level)
      ),
      true
    );
  END IF;
  
  v_result := jsonb_build_object(
    'xp_earned', v_final_amount,
    'multiplier', v_streak_multiplier,
    'old_level', v_old_level,
    'new_level', v_new_level,
    'leveled_up', v_new_level > v_old_level,
    'current_xp', v_new_xp,
    'rank_name', public.get_rank_name(v_new_level)
  );
  
  RETURN v_result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.award_xp_on_follower_gained()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  PERFORM award_xp(NEW.following_id, 3, 'follower_gained', NEW.id, 'Gained a new follower');
  PERFORM check_and_award_badges(NEW.following_id);
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.award_xp_on_post_comment()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  PERFORM award_xp(NEW.user_id, 2, 'comment_created', NEW.id, 'Left a comment');
  PERFORM check_and_award_badges(NEW.user_id);
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.award_xp_on_post_created()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  PERFORM award_xp(NEW.user_id, 5, 'post_created', NEW.id, 'Created a community post');
  PERFORM check_and_award_badges(NEW.user_id);
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.award_xp_on_prompt_comment()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  PERFORM award_xp(NEW.user_id, 2, 'comment_created', NEW.id, 'Left a prompt comment');
  PERFORM check_and_award_badges(NEW.user_id);
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.award_xp_on_prompt_shared()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.is_public = true THEN
    PERFORM award_xp(NEW.user_id, 10, 'prompt_shared', NEW.id, 'Shared a public prompt');
    PERFORM check_and_award_badges(NEW.user_id);
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.award_xp_on_rating_received()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.award_xp_on_reply_created()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  PERFORM award_xp(NEW.user_id, 3, 'reply_created', NEW.id, 'Posted a forum reply');
  PERFORM check_and_award_badges(NEW.user_id);
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.award_xp_on_thread_created()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  PERFORM award_xp(NEW.user_id, 10, 'thread_created', NEW.id, 'Created a forum thread');
  PERFORM check_and_award_badges(NEW.user_id);
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.calculate_level_from_xp(xp integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  level INTEGER := 1;
  thresholds INTEGER[] := ARRAY[0, 100, 300, 600, 1000, 1800, 3000, 5000, 8000, 15000];
BEGIN
  FOR i IN REVERSE 10..1 LOOP
    IF xp >= thresholds[i] THEN
      level := i;
      EXIT;
    END IF;
  END LOOP;
  RETURN level;
END;
$function$;

CREATE OR REPLACE FUNCTION public.change_user_tier(target_user_id uuid, new_tier text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  deleted_count integer;
  inserted_role app_role;
  result jsonb;
BEGIN
  -- Check if caller is admin
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Unauthorized: Admin access required';
  END IF;

  -- Validate target user exists
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = target_user_id) THEN
    RAISE EXCEPTION 'User not found: %', target_user_id;
  END IF;

  -- Validate tier value
  IF new_tier NOT IN ('basic', 'elite', 'beast') THEN
    RAISE EXCEPTION 'Invalid tier: %. Must be one of: basic, elite, beast', new_tier;
  END IF;

  -- Remove existing non-admin roles
  DELETE FROM public.user_roles
  WHERE user_id = target_user_id 
    AND role IN ('user'::app_role, 'elite_member'::app_role, 'beast'::app_role);
  
  GET DIAGNOSTICS deleted_count = ROW_COUNT;

  -- Determine which role to insert
  IF new_tier = 'beast' THEN
    inserted_role := 'beast'::app_role;
  ELSIF new_tier = 'elite' THEN
    inserted_role := 'elite_member'::app_role;
  ELSE
    inserted_role := 'user'::app_role;
  END IF;

  -- Add new role
  INSERT INTO public.user_roles (user_id, role)
  VALUES (target_user_id, inserted_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  -- Return success result with details
  result := jsonb_build_object(
    'success', true,
    'user_id', target_user_id,
    'new_tier', new_tier,
    'new_role', inserted_role,
    'deleted_count', deleted_count
  );

  RETURN result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.check_and_award_badges(p_user_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.check_gamma_quota(p_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_plan RECORD;
  v_current_month_start DATE;
  v_used INTEGER;
  v_user_role TEXT;
  v_plan_type TEXT;
  v_monthly_limit INTEGER;
BEGIN
  v_current_month_start := DATE_TRUNC('month', CURRENT_DATE)::DATE;
  
  -- Check user's role from user_roles table
  SELECT role::text INTO v_user_role
  FROM user_roles
  WHERE user_id = p_user_id
  ORDER BY 
    CASE role::text
      WHEN 'admin' THEN 1
      WHEN 'infinity_member' THEN 2
      WHEN 'elite_member' THEN 3
      WHEN 'pro_member' THEN 4
      WHEN 'moderator' THEN 5
      WHEN 'user' THEN 6
      ELSE 7
    END
  LIMIT 1;
  
  -- Determine plan type and limit based on role
  CASE v_user_role
    WHEN 'admin' THEN
      v_plan_type := 'admin';
      v_monthly_limit := 999999;
    WHEN 'infinity_member' THEN
      v_plan_type := 'infinity';
      v_monthly_limit := 999999;
    WHEN 'elite_member' THEN
      v_plan_type := 'elite';
      v_monthly_limit := 999999;
    WHEN 'pro_member' THEN
      v_plan_type := 'pro';
      v_monthly_limit := 100;
    ELSE
      v_plan_type := 'free';
      v_monthly_limit := 10;
  END CASE;
  
  -- Insert with correct plan based on user's role, or update if role changed
  INSERT INTO user_gamma_plans (user_id, plan_type, monthly_limit, current_month_usage, last_reset_date)
  VALUES (p_user_id, v_plan_type, v_monthly_limit, 0, v_current_month_start)
  ON CONFLICT (user_id) DO UPDATE
  SET plan_type = EXCLUDED.plan_type,
      monthly_limit = EXCLUDED.monthly_limit
  WHERE user_gamma_plans.plan_type != EXCLUDED.plan_type;
  
  SELECT * INTO v_plan
  FROM user_gamma_plans
  WHERE user_id = p_user_id;
  
  IF v_plan.last_reset_date < v_current_month_start THEN
    UPDATE user_gamma_plans
    SET current_month_usage = 0,
        last_reset_date = v_current_month_start,
        updated_at = now()
    WHERE user_id = p_user_id
    RETURNING * INTO v_plan;
  END IF;
  
  SELECT COUNT(*) INTO v_used
  FROM gamma_generations
  WHERE user_id = p_user_id
    AND success = true
    AND created_at >= v_current_month_start;
  
  RETURN jsonb_build_object(
    'used', v_used,
    'limit', v_plan.monthly_limit,
    'remaining', GREATEST(0, v_plan.monthly_limit - v_used),
    'exceeded', v_used >= v_plan.monthly_limit,
    'plan_type', v_plan.plan_type
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.check_storage_infrastructure()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  result jsonb;
  buckets_check jsonb;
  policies_check jsonb;
  missing_buckets text[];
  missing_policies text[];
  required_buckets text[] := ARRAY[
    'avatars', 'chat-documents', 'chat-images', 'knowledge-base-docs',
    'landing-page-logos', 'landing-page-previews', 'lora-training',
    'music-tracks', 'post-images', 'prompt-images', 'published-landing-pages',
    'style-thumbnails', 'user-images', 'user-library', 'user-uploads', 'user_uploads'
  ];
  bucket_name text;
BEGIN
  -- Check if caller is admin
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Unauthorized: Admin access required';
  END IF;

  -- Check for missing buckets
  SELECT array_agg(rb) INTO missing_buckets
  FROM unnest(required_buckets) rb
  WHERE NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id = rb);

  -- Get existing buckets
  SELECT jsonb_agg(jsonb_build_object('id', id, 'name', name, 'public', public))
  INTO buckets_check
  FROM storage.buckets;

  -- Get policy count per bucket
  SELECT jsonb_object_agg(
    bucket_id,
    policy_count
  ) INTO policies_check
  FROM (
    SELECT 
      COALESCE(
        (regexp_matches(qual::text, '''([^'']+)'''))[1],
        'unknown'
      ) as bucket_id,
      COUNT(*) as policy_count
    FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
    GROUP BY bucket_id
  ) sub;

  result := jsonb_build_object(
    'status', CASE WHEN missing_buckets IS NULL OR array_length(missing_buckets, 1) IS NULL THEN 'healthy' ELSE 'issues_found' END,
    'timestamp', now(),
    'buckets', jsonb_build_object(
      'total', (SELECT COUNT(*) FROM storage.buckets),
      'missing', COALESCE(missing_buckets, ARRAY[]::text[]),
      'list', buckets_check
    ),
    'policies', jsonb_build_object(
      'total', (SELECT COUNT(*) FROM pg_policies WHERE schemaname = 'storage'),
      'by_bucket', policies_check
    )
  );

  RETURN result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.cleanup_deleted_conversations()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  DELETE FROM public.conversations
  WHERE deleted_at IS NOT NULL
  AND deleted_at < NOW() - INTERVAL '30 days';
END;
$function$;

CREATE OR REPLACE FUNCTION public.cleanup_expired_video_jobs()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE public.pending_video_jobs
  SET status = 'expired'
  WHERE status = 'pending'
  AND expires_at < now();
  
  -- Delete expired/completed/failed jobs older than 72 hours (was 24 hours)
  DELETE FROM public.pending_video_jobs
  WHERE status IN ('expired', 'completed', 'failed')
  AND updated_at < now() - interval '72 hours';
END;
$function$;

CREATE OR REPLACE FUNCTION public.cleanup_old_chat_jobs()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  DELETE FROM public.chat_jobs
  WHERE status = 'completed'
    AND created_at < now() - interval '2 days';

  DELETE FROM public.chat_jobs
  WHERE status IN ('failed', 'timeout', 'recovered')
    AND created_at < now() - interval '7 days';
END;
$function$;

CREATE OR REPLACE FUNCTION public.cleanup_old_usage_logs()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  DELETE FROM public.usage_logs
  WHERE created_at < now() - interval '30 days';
END;
$function$;

CREATE OR REPLACE FUNCTION public.cleanup_stale_chat_jobs()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Mark jobs processing for > 10 minutes as timeout
  UPDATE public.chat_jobs
  SET status = 'timeout', 
      error_message = 'Job timed out after 10 minutes',
      completed_at = now()
  WHERE status = 'processing'
  AND started_at < now() - interval '10 minutes';
  
  -- Delete completed/failed/timeout jobs older than 24 hours
  DELETE FROM public.chat_jobs
  WHERE status IN ('completed', 'failed', 'timeout')
  AND created_at < now() - interval '24 hours';
END;
$function$;

CREATE OR REPLACE FUNCTION public.complete_elite_signup(_user_id uuid, _invite_code text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Verify this is being called for the authenticated user
  IF auth.uid() != _user_id THEN
    RAISE EXCEPTION 'Unauthorized: Can only complete signup for yourself';
  END IF;

  -- Assign elite_member role
  INSERT INTO public.user_roles (user_id, role)
  VALUES (_user_id, 'elite_member'::app_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  -- Create elite invite code
  INSERT INTO public.invite_codes (
    code,
    created_by,
    membership_tier,
    max_uses,
    is_active
  ) VALUES (
    _invite_code,
    _user_id,
    'elite',
    100,
    true
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.complete_elite_signup(_user_id uuid, _invite_code text, _signup_source text DEFAULT 'infinity'::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  INSERT INTO public.user_roles (user_id, role)
  VALUES (_user_id, 'elite_member')
  ON CONFLICT (user_id, role) DO NOTHING;

  INSERT INTO public.invite_codes (code, created_by, max_uses, membership_tier, notes)
  VALUES (_invite_code, _user_id, 999999, 'elite', 'Pro Account - Unlimited Invites');

  UPDATE public.profiles
  SET signup_source = _signup_source
  WHERE id = _user_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.create_default_kb_for_user(_user_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Only create if user doesn't already have a KB
  IF NOT EXISTS (
    SELECT 1 FROM knowledge_bases WHERE user_id = _user_id
  ) THEN
    INSERT INTO knowledge_bases (user_id, name, description, color)
    VALUES (
      _user_id,
      'My Knowledge Base',
      'Your default knowledge base for storing documents and information',
      '#3B82F6'
    );
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.create_elite_invite_code_for_new_user(_user_id uuid, _code text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Verify this is being called for the authenticated user
  IF auth.uid() != _user_id THEN
    RAISE EXCEPTION 'Unauthorized: Can only create invite code for yourself';
  END IF;

  -- Create the invite code
  INSERT INTO public.invite_codes (
    code,
    created_by,
    membership_tier,
    max_uses,
    is_active
  ) VALUES (
    _code,
    _user_id,
    'elite',
    100,
    true
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.create_kb_for_completed_brand_voice()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_count INTEGER;
  v_brand_voice RECORD;
  v_kb_exists BOOLEAN;
  v_kb_id UUID;
  v_doc_id UUID;
  v_responses TEXT;
  v_response RECORD;
  v_chunk_index INTEGER := 0;
BEGIN
  -- Count total responses for this brand voice
  SELECT COUNT(*) INTO v_count
  FROM public.brand_voice_responses
  WHERE brand_voice_id = NEW.brand_voice_id;
  
  -- If we now have exactly 80 responses (completed)
  IF v_count = 80 THEN
    -- Check if KB already exists for this brand voice
    SELECT EXISTS(
      SELECT 1 FROM public.knowledge_bases 
      WHERE brand_voice_id = NEW.brand_voice_id
    ) INTO v_kb_exists;
    
    -- Only create if it doesn't exist
    IF NOT v_kb_exists THEN
      -- Get brand voice details
      SELECT * INTO v_brand_voice
      FROM public.brand_voices
      WHERE id = NEW.brand_voice_id;
      
      -- Create knowledge base entry
      INSERT INTO public.knowledge_bases (
        user_id,
        name,
        description,
        color,
        brand_voice_id,
        is_shared
      ) VALUES (
        v_brand_voice.user_id,
        'Brand Voice: ' || v_brand_voice.name,
        'Completed brand voice with 80 questions answered',
        '#8B5CF6',
        v_brand_voice.id,
        false
      ) RETURNING id INTO v_kb_id;
      
      -- Create a document for the brand voice responses
      INSERT INTO public.knowledge_base_documents (
        kb_id,
        file_name,
        title,
        status,
        chunk_count
      ) VALUES (
        v_kb_id,
        v_brand_voice.name || ' - Brand Voice Responses.txt',
        v_brand_voice.name || ' Responses',
        'completed',
        80
      ) RETURNING id INTO v_doc_id;
      
      -- Insert all responses as chunks
      FOR v_response IN
        SELECT question_text, response_text, response_method
        FROM public.brand_voice_responses
        WHERE brand_voice_id = NEW.brand_voice_id
        ORDER BY answered_at
      LOOP
        INSERT INTO public.knowledge_base_chunks (
          kb_id,
          document_id,
          chunk_index,
          content
        ) VALUES (
          v_kb_id,
          v_doc_id,
          v_chunk_index,
          'Q: ' || v_response.question_text || E'\n\nA: ' || 
          COALESCE(v_response.response_text, '[Audio/Voice response - Method: ' || v_response.response_method || ']')
        );
        
        v_chunk_index := v_chunk_index + 1;
      END LOOP;
      
      -- Update document with actual chunk count
      UPDATE public.knowledge_base_documents
      SET chunk_count = v_chunk_index
      WHERE id = v_doc_id;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.decrement_user_invites()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Don't decrement for admins or elite members (they have unlimited)
  IF NOT (
    public.has_role(NEW.created_by, 'admin'::app_role) OR 
    public.has_role(NEW.created_by, 'elite_member'::app_role)
  ) THEN
    UPDATE public.profiles
    SET available_invites = available_invites - 1
    WHERE id = NEW.created_by AND available_invites > 0;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.generate_landing_page_slug(business_name text, project_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  base_slug TEXT;
  final_slug TEXT;
  counter INTEGER := 0;
BEGIN
  -- Create base slug from business name
  base_slug := lower(regexp_replace(business_name, '[^a-zA-Z0-9]+', '-', 'g'));
  base_slug := trim(both '-' from base_slug);
  
  -- Try to find unique slug
  final_slug := base_slug;
  
  LOOP
    -- Check if slug exists (excluding current project)
    IF NOT EXISTS (
      SELECT 1 FROM landing_page_projects 
      WHERE slug = final_slug AND id != project_id
    ) THEN
      RETURN final_slug;
    END IF;
    
    -- Increment counter and try again
    counter := counter + 1;
    final_slug := base_slug || '-' || counter;
  END LOOP;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_affiliate_link_by_invite_code(invite_code_param text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  creator_affiliate_link text;
BEGIN
  -- Get the affiliate link of the user who created the invite code
  SELECT p.affiliate_link INTO creator_affiliate_link
  FROM public.invite_codes ic
  JOIN public.profiles p ON ic.created_by = p.id
  WHERE ic.code = invite_code_param
  LIMIT 1;
  
  RETURN creator_affiliate_link;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_affiliate_link_by_user_id(_user_id uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT affiliate_link FROM public.profiles WHERE id = _user_id;
$function$;

CREATE OR REPLACE FUNCTION public.get_all_users_for_admin()
 RETURNS TABLE(id uuid, email text, display_name text, created_at timestamp with time zone, total_prompts_transformed integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Check if caller is admin using new has_role function
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Unauthorized: Admin access required';
  END IF;

  -- Return all users
  RETURN QUERY
  SELECT 
    profiles.id,
    profiles.email,
    profiles.display_name,
    profiles.created_at,
    profiles.total_prompts_transformed
  FROM public.profiles
  ORDER BY profiles.created_at DESC;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_column_types(table_name text)
 RETURNS TABLE(column_name text, data_type text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  SELECT 
    a.attname::TEXT as column_name,
    format_type(a.atttypid, a.atttypmod)::TEXT as data_type
  FROM pg_attribute a
  JOIN pg_class c ON a.attrelid = c.oid
  JOIN pg_namespace n ON c.relnamespace = n.oid
  WHERE c.relname = table_name
    AND n.nspname = 'public'
    AND a.attnum > 0
    AND NOT a.attisdropped;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_generated_columns(table_name text)
 RETURNS TABLE(column_name text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  SELECT a.attname::TEXT
  FROM pg_attribute a
  JOIN pg_class c ON a.attrelid = c.oid
  JOIN pg_namespace n ON c.relnamespace = n.oid
  WHERE c.relname = table_name
    AND n.nspname = 'public'
    AND a.attgenerated != ''
    AND NOT a.attisdropped;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_primary_key(table_name text)
 RETURNS TABLE(column_name text)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
  select kcu.column_name
  from information_schema.table_constraints tc
  join information_schema.key_column_usage kcu
    on tc.constraint_name = kcu.constraint_name
   and tc.table_schema = kcu.table_schema
  where tc.constraint_type = 'PRIMARY KEY'
    and tc.table_name = get_primary_key.table_name
    and tc.table_schema = 'public';
$function$;

CREATE OR REPLACE FUNCTION public.get_prompt_master_leaderboard()
 RETURNS TABLE(user_id uuid, display_name text, total_ratings bigint, average_rating numeric, prompt_count bigint, score numeric)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  SELECT 
    p.user_id,
    COALESCE(prof.display_name, 'Anonymous') as display_name,
    SUM(p.rating_count)::BIGINT as total_ratings,
    ROUND(AVG(p.average_rating), 2) as average_rating,
    COUNT(p.id)::BIGINT as prompt_count,
    ROUND(AVG(p.average_rating) * LOG(SUM(p.rating_count) + 1), 2) as score
  FROM prompts p
  LEFT JOIN profiles prof ON p.user_id = prof.id
  WHERE p.is_public = true 
    AND p.rating_count > 0
  GROUP BY p.user_id, prof.display_name
  HAVING SUM(p.rating_count) > 0
  ORDER BY score DESC, total_ratings DESC
  LIMIT 5;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_public_tables()
 RETURNS TABLE(table_name text)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH RECURSIVE fk_deps AS (
    SELECT
      conrelid::regclass::text AS child,
      confrelid::regclass::text AS parent
    FROM pg_constraint
    WHERE contype = 'f'
      AND connamespace = 'public'::regnamespace
  ),
  all_tables AS (
    SELECT tablename::text AS table_name
    FROM pg_tables
    WHERE schemaname = 'public'
  ),
  ordered AS (
    -- Start with all root tables (tables with no parents)
    SELECT 
      table_name, 
      0 AS depth
    FROM all_tables
    WHERE table_name NOT IN (SELECT child FROM fk_deps)

    UNION ALL

    -- Recursively add child tables
    SELECT 
      f.child, 
      o.depth + 1
    FROM ordered o
    JOIN fk_deps f ON f.parent = o.table_name
  ),
  -- Combine ordered tables with any isolated tables
  all_with_depth AS (
    SELECT table_name, COALESCE(MIN(depth), 999) AS min_depth
    FROM all_tables
    LEFT JOIN ordered USING (table_name)
    GROUP BY table_name
  )
  SELECT table_name
  FROM all_with_depth
  ORDER BY min_depth, table_name;
$function$;

CREATE OR REPLACE FUNCTION public.get_rank_name(level integer)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN CASE level
    WHEN 1 THEN 'Novice'
    WHEN 2 THEN 'Apprentice'
    WHEN 3 THEN 'Creator'
    WHEN 4 THEN 'Craftsman'
    WHEN 5 THEN 'Expert'
    WHEN 6 THEN 'Master'
    WHEN 7 THEN 'Virtuoso'
    WHEN 8 THEN 'Legend'
    WHEN 9 THEN 'Champion'
    WHEN 10 THEN 'Mythic'
    ELSE 'Novice'
  END;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_schema_ddl(schema_name text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  ddl_output text := '';
  table_record record;
  column_record record;
  constraint_record record;
  index_record record;
BEGIN
  -- Loop through all tables in the specified schema
  FOR table_record IN
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = schema_name
    ORDER BY tablename
  LOOP
    -- Start CREATE TABLE statement
    ddl_output := ddl_output || 'CREATE TABLE ' || schema_name || '.' || table_record.tablename || ' (' || E'\n';
    
    -- Add columns
    FOR column_record IN
      SELECT 
        column_name,
        data_type,
        character_maximum_length,
        column_default,
        is_nullable,
        udt_name
      FROM information_schema.columns
      WHERE table_schema = schema_name
        AND table_name = table_record.tablename
      ORDER BY ordinal_position
    LOOP
      ddl_output := ddl_output || '  ' || column_record.column_name || ' ';
      
      -- Add data type
      IF column_record.data_type = 'USER-DEFINED' THEN
        ddl_output := ddl_output || column_record.udt_name;
      ELSIF column_record.character_maximum_length IS NOT NULL THEN
        ddl_output := ddl_output || column_record.data_type || '(' || column_record.character_maximum_length || ')';
      ELSE
        ddl_output := ddl_output || column_record.data_type;
      END IF;
      
      -- Add default value
      IF column_record.column_default IS NOT NULL THEN
        ddl_output := ddl_output || ' DEFAULT ' || column_record.column_default;
      END IF;
      
      -- Add NOT NULL constraint
      IF column_record.is_nullable = 'NO' THEN
        ddl_output := ddl_output || ' NOT NULL';
      END IF;
      
      ddl_output := ddl_output || ',' || E'\n';
    END LOOP;
    
    -- Add table constraints (primary keys, foreign keys, unique, check)
    FOR constraint_record IN
      SELECT
        tc.constraint_name,
        tc.constraint_type,
        kcu.column_name,
        ccu.table_name AS foreign_table_name,
        ccu.column_name AS foreign_column_name,
        pg_get_constraintdef(pgc.oid) AS constraint_def
      FROM information_schema.table_constraints tc
      LEFT JOIN information_schema.key_column_usage kcu
        ON tc.constraint_name = kcu.constraint_name
        AND tc.table_schema = kcu.table_schema
      LEFT JOIN information_schema.constraint_column_usage ccu
        ON ccu.constraint_name = tc.constraint_name
        AND ccu.table_schema = tc.table_schema
      LEFT JOIN pg_constraint pgc
        ON pgc.conname = tc.constraint_name
      WHERE tc.table_schema = schema_name
        AND tc.table_name = table_record.tablename
      ORDER BY tc.constraint_type DESC
    LOOP
      ddl_output := ddl_output || '  CONSTRAINT ' || constraint_record.constraint_name || ' ';
      ddl_output := ddl_output || constraint_record.constraint_def || ',' || E'\n';
    END LOOP;
    
    -- Remove trailing comma and newline, close table definition
    ddl_output := rtrim(ddl_output, ',' || E'\n') || E'\n);' || E'\n\n';
    
    -- Add indexes for this table
    FOR index_record IN
      SELECT indexdef
      FROM pg_indexes
      WHERE schemaname = schema_name
        AND tablename = table_record.tablename
        AND indexname NOT LIKE '%_pkey'
    LOOP
      ddl_output := ddl_output || index_record.indexdef || ';' || E'\n';
    END LOOP;
    
    ddl_output := ddl_output || E'\n';
  END LOOP;
  
  RETURN ddl_output;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_user_community_stats(p_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_xp RECORD;
  v_streak RECORD;
  v_badge_count INTEGER;
  v_follower_count INTEGER;
  v_following_count INTEGER;
  v_prompt_count INTEGER;
BEGIN
  SELECT * INTO v_xp FROM public.user_xp WHERE user_id = p_user_id;
  SELECT * INTO v_streak FROM public.user_streaks WHERE user_id = p_user_id;
  SELECT COUNT(*) INTO v_badge_count FROM public.user_badges WHERE user_id = p_user_id;
  SELECT COUNT(*) INTO v_follower_count FROM public.user_follows WHERE following_id = p_user_id;
  SELECT COUNT(*) INTO v_following_count FROM public.user_follows WHERE follower_id = p_user_id;
  SELECT COUNT(*) INTO v_prompt_count FROM public.prompts WHERE user_id = p_user_id AND is_public = true;
  
  RETURN jsonb_build_object(
    'level', COALESCE(v_xp.current_level, 1),
    'rank_name', COALESCE(v_xp.rank_name, 'Novice'),
    'current_xp', COALESCE(v_xp.current_xp, 0),
    'total_xp', COALESCE(v_xp.total_xp_earned, 0),
    'current_streak', COALESCE(v_streak.current_streak, 0),
    'longest_streak', COALESCE(v_streak.longest_streak, 0),
    'badge_count', v_badge_count,
    'follower_count', v_follower_count,
    'following_count', v_following_count,
    'prompt_count', v_prompt_count
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_video_usage(p_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_is_unlimited BOOLEAN := false;
  v_monthly_limit INTEGER := 10;
  v_gen_count INTEGER := 0;
  v_refund_count INTEGER := 0;
  v_net_usage INTEGER := 0;
  v_month_start TIMESTAMPTZ;
  v_next_reset TIMESTAMPTZ;
BEGIN
  -- Check for unlimited roles
  SELECT EXISTS(
    SELECT 1 FROM public.user_roles
    WHERE user_id = p_user_id
    AND role IN ('admin'::app_role, 'beast'::app_role)
  ) INTO v_is_unlimited;

  -- Get user plan limit
  SELECT monthly_limit INTO v_monthly_limit
  FROM public.user_video_plans
  WHERE user_id = p_user_id;
  
  v_monthly_limit := COALESCE(v_monthly_limit, 10);

  -- Calculate month boundaries in UTC
  v_month_start := DATE_TRUNC('month', NOW());
  v_next_reset := DATE_TRUNC('month', NOW()) + INTERVAL '1 month';

  -- Count generations this month
  SELECT COUNT(*) INTO v_gen_count
  FROM public.usage_logs
  WHERE user_id = p_user_id
  AND feature_type = 'video_generation'
  AND created_at >= v_month_start;

  -- Count refunds this month
  SELECT COUNT(*) INTO v_refund_count
  FROM public.usage_logs
  WHERE user_id = p_user_id
  AND feature_type = 'video_generation_refund'
  AND created_at >= v_month_start;

  v_net_usage := GREATEST(0, v_gen_count - v_refund_count);

  RETURN jsonb_build_object(
    'monthly_limit', v_monthly_limit,
    'generation_count', v_gen_count,
    'refund_count', v_refund_count,
    'net_usage', v_net_usage,
    'is_unlimited', v_is_unlimited,
    'next_reset_at', v_next_reset
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.grant_invites_to_all_users(invite_count integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Check if caller is admin using new has_role function
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Unauthorized: Admin access required';
  END IF;

  -- Grant invites to all non-admin users
  UPDATE public.profiles
  SET available_invites = available_invites + invite_count
  WHERE NOT public.has_role(id, 'admin');
END;
$function$;

CREATE OR REPLACE FUNCTION public.grant_invites_to_user(target_user_id uuid, invite_count integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Check if caller is admin using new has_role function
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Unauthorized: Admin access required';
  END IF;

  -- Grant invites
  UPDATE public.profiles
  SET available_invites = available_invites + invite_count
  WHERE id = target_user_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  existing_profile_id uuid;
BEGIN
  -- Check for orphaned profile (profile exists but auth user was deleted)
  SELECT id INTO existing_profile_id
  FROM public.profiles
  WHERE email = NEW.email
    AND NOT EXISTS (SELECT 1 FROM auth.users WHERE id = profiles.id);
  
  IF existing_profile_id IS NOT NULL THEN
    -- Re-link all data to the new user ID
    UPDATE public.prompts SET user_id = NEW.id WHERE user_id = existing_profile_id;
    UPDATE public.conversations SET user_id = NEW.id WHERE user_id = existing_profile_id;
    UPDATE public.messages SET user_id = NEW.id WHERE user_id = existing_profile_id;
    UPDATE public.invite_requests SET user_id = NEW.id WHERE user_id = existing_profile_id;
    -- Update the orphaned profile to use the new user ID
    UPDATE public.profiles SET id = NEW.id WHERE id = existing_profile_id;
  ELSE
    -- Normal signup - create new profile
    INSERT INTO public.profiles (id, email, display_name, available_invites)
    VALUES (
      NEW.id,
      NEW.email,
      COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
      5
    );
  END IF;
  
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$function$;

CREATE OR REPLACE FUNCTION public.increment_copy_count(prompt_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE public.prompts
  SET copy_count = copy_count + 1
  WHERE id = prompt_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.increment_prompts_transformed(user_id_param uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE public.profiles
  SET total_prompts_transformed = total_prompts_transformed + 1
  WHERE id = user_id_param;
END;
$function$;

CREATE OR REPLACE FUNCTION public.is_workspace_admin(_user_id uuid, _workspace_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM workspace_members
    WHERE workspace_id = _workspace_id
    AND user_id = _user_id
    AND role IN ('owner', 'admin')
  )
$function$;

CREATE OR REPLACE FUNCTION public.match_conversation_messages(query_embedding vector, conversation_id_param uuid, exclude_message_ids uuid[] DEFAULT ARRAY[]::uuid[], match_count integer DEFAULT 5, min_similarity double precision DEFAULT 0.75)
 RETURNS TABLE(id uuid, role text, content text, created_at timestamp with time zone, similarity double precision)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    m.id,
    m.role,
    m.content,
    m.created_at,
    1 - (m.embedding <=> query_embedding) AS similarity
  FROM public.messages m
  WHERE m.conversation_id = conversation_id_param
    AND m.embedding IS NOT NULL
    AND NOT (m.id = ANY(exclude_message_ids))
    AND 1 - (m.embedding <=> query_embedding) >= min_similarity
  ORDER BY m.embedding <=> query_embedding
  LIMIT match_count;
END;
$function$;

CREATE OR REPLACE FUNCTION public.notify_suggestion_completed()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.status = 'completed' AND (OLD.status IS NULL OR OLD.status != 'completed') THEN
    INSERT INTO notifications (user_id, type, title, message, related_id)
    VALUES (
      NEW.user_id,
      'suggestion_completed',
      'Your Suggestion Was Completed! 🎉',
      'Great news! We''ve completed your suggestion: ' || NEW.title || 
      CASE 
        WHEN NEW.admin_notes IS NOT NULL THEN '. ' || NEW.admin_notes
        ELSE ''
      END,
      NEW.id
    );
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.notify_user_on_admin_comment()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_is_admin BOOLEAN;
  v_suggestion_user_id UUID;
  v_suggestion_title TEXT;
BEGIN
  -- Check if commenter is admin
  SELECT EXISTS(
    SELECT 1 FROM user_roles
    WHERE user_id = NEW.user_id AND role = 'admin'
  ) INTO v_is_admin;
  
  -- Get suggestion details
  SELECT user_id, title INTO v_suggestion_user_id, v_suggestion_title
  FROM suggestions
  WHERE id = NEW.suggestion_id;
  
  -- If admin commented, notify the suggestion owner
  IF v_is_admin AND v_suggestion_user_id != NEW.user_id THEN
    INSERT INTO notifications (user_id, type, title, message, related_id)
    VALUES (
      v_suggestion_user_id,
      'suggestion_comment',
      'New Comment on Your Suggestion',
      'An admin replied to your suggestion: ' || v_suggestion_title,
      NEW.suggestion_id
    );
  END IF;
  
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.prevent_duplicate_messages()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF EXISTS (
    SELECT 1 FROM messages
    WHERE conversation_id = NEW.conversation_id
      AND role = NEW.role
      AND content = NEW.content
      AND created_at > NOW() - INTERVAL '10 seconds'
  ) THEN
    RETURN NULL; -- Skip the insert
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.process_invite_code_on_signup()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  invite_code_value text;
  referrer_affiliate text;
  direct_referrer_link text;
BEGIN
  -- Get invite code and direct referrer link from user metadata
  SELECT 
    raw_user_meta_data->>'invite_code',
    raw_user_meta_data->>'referrer_affiliate_link'
  INTO invite_code_value, direct_referrer_link
  FROM auth.users
  WHERE id = NEW.id;

  -- Prioritize direct referrer link from shared prompts over invite code referrer
  IF direct_referrer_link IS NOT NULL AND direct_referrer_link != '' THEN
    referrer_affiliate := direct_referrer_link;
  ELSIF invite_code_value IS NOT NULL AND invite_code_value != '' THEN
    -- Get referrer's affiliate link from invite code creator
    SELECT p.affiliate_link INTO referrer_affiliate
    FROM public.invite_codes ic
    JOIN public.profiles p ON ic.created_by = p.id
    WHERE ic.code = invite_code_value
    LIMIT 1;
  END IF;
  
  -- Store referrer's affiliate link on new user's profile if found
  IF referrer_affiliate IS NOT NULL AND referrer_affiliate != '' THEN
    UPDATE public.profiles
    SET referrer_affiliate_link = referrer_affiliate
    WHERE id = NEW.id;
  END IF;
  
  -- Process the invite code (existing functionality)
  IF invite_code_value IS NOT NULL AND invite_code_value != '' THEN
    PERFORM public.use_invite_code(invite_code_value, NEW.id);
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.recalculate_competitor_stats(competitor_id_param uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_total_emails integer;
  v_first_email timestamp with time zone;
  v_last_email timestamp with time zone;
  v_avg_per_week numeric;
  v_common_day text;
  v_common_time time;
  v_days_diff numeric;
BEGIN
  -- Calculate total emails
  SELECT COUNT(*) INTO v_total_emails
  FROM competitor_emails
  WHERE competitor_id = competitor_id_param;

  -- Get first and last email dates
  SELECT MIN(send_datetime), MAX(send_datetime)
  INTO v_first_email, v_last_email
  FROM competitor_emails
  WHERE competitor_id = competitor_id_param;

  -- Calculate average emails per week
  IF v_first_email IS NOT NULL AND v_last_email IS NOT NULL THEN
    v_days_diff := EXTRACT(EPOCH FROM (v_last_email - v_first_email)) / 86400;
    
    IF v_days_diff >= 7 THEN
      v_avg_per_week := (v_total_emails::numeric / v_days_diff) * 7;
    ELSE
      v_avg_per_week := v_total_emails;
    END IF;
  ELSE
    v_avg_per_week := 0;
  END IF;

  -- Find most common send day
  SELECT day_of_week INTO v_common_day
  FROM competitor_emails
  WHERE competitor_id = competitor_id_param
    AND day_of_week IS NOT NULL
  GROUP BY day_of_week
  ORDER BY COUNT(*) DESC
  LIMIT 1;

  -- Find most common send time (rounded to hour)
  SELECT time_of_day INTO v_common_time
  FROM competitor_emails
  WHERE competitor_id = competitor_id_param
    AND time_of_day IS NOT NULL
  GROUP BY time_of_day
  ORDER BY COUNT(*) DESC
  LIMIT 1;

  -- Update competitor record
  UPDATE competitors
  SET
    total_emails = v_total_emails,
    first_email_date = v_first_email,
    last_email_date = v_last_email,
    avg_emails_per_week = v_avg_per_week,
    most_common_send_day = v_common_day,
    most_common_send_time = v_common_time,
    updated_at = now()
  WHERE id = competitor_id_param;
END;
$function$;

CREATE OR REPLACE FUNCTION public.reset_monthly_token_allocation(p_user_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Reset gamma plan usage for the new billing period
  UPDATE public.user_gamma_plans
  SET current_month_usage = 0,
      updated_at = now()
  WHERE user_id = p_user_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.search_kb_chunks(query_embedding vector, kb_id_param uuid, match_count integer DEFAULT 5)
 RETURNS TABLE(id uuid, content text, chunk_index integer, metadata jsonb, document_id uuid, similarity double precision)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    kbc.id,
    kbc.content,
    kbc.chunk_index,
    kbc.metadata,
    kbc.document_id,
    1 - (kbc.embedding <=> query_embedding) as similarity
  FROM public.knowledge_base_chunks kbc
  WHERE kbc.kb_id = kb_id_param
    AND kbc.embedding IS NOT NULL
  ORDER BY kbc.embedding <=> query_embedding
  LIMIT match_count;
END;
$function$;

CREATE OR REPLACE FUNCTION public.search_memory(query_embedding vector, user_id_param uuid, match_count integer DEFAULT 3)
 RETURNS TABLE(id uuid, summary text, conversation_context text, similarity double precision)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    cm.id,
    cm.summary,
    cm.conversation_context,
    1 - (cm.embedding <=> query_embedding) as similarity
  FROM public.chat_memory cm
  WHERE cm.user_id = user_id_param
    AND cm.embedding IS NOT NULL
  ORDER BY cm.embedding <=> query_embedding
  LIMIT match_count;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sync_subscription_to_role(p_user_id uuid, p_tier text, p_action text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_role app_role;
BEGIN
  -- Map tier to role
  IF p_tier = 'beast' THEN
    v_role := 'beast'::app_role;
  ELSIF p_tier = 'elite' THEN
    v_role := 'elite_member'::app_role;
  ELSE
    v_role := 'user'::app_role;
  END IF;

  IF p_action = 'grant' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (p_user_id, v_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  ELSIF p_action = 'revoke' THEN
    DELETE FROM public.user_roles
    WHERE user_id = p_user_id AND role = v_role;
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_conversation_timestamp()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE public.conversations
  SET updated_at = now()
  WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_forum_category_thread_count()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE forum_categories
    SET thread_count = thread_count + 1
    WHERE id = NEW.category_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE forum_categories
    SET thread_count = thread_count - 1
    WHERE id = OLD.category_id;
    RETURN OLD;
  ELSIF TG_OP = 'UPDATE' AND OLD.category_id != NEW.category_id THEN
    -- Thread moved to different category
    UPDATE forum_categories
    SET thread_count = thread_count - 1
    WHERE id = OLD.category_id;
    UPDATE forum_categories
    SET thread_count = thread_count + 1
    WHERE id = NEW.category_id;
    RETURN NEW;
  END IF;
  RETURN NULL;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_gamma_usage()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.success = true THEN
    UPDATE user_gamma_plans
    SET current_month_usage = current_month_usage + 1,
        updated_at = now()
    WHERE user_id = NEW.user_id;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_lead_magnet_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $function$;

CREATE OR REPLACE FUNCTION public.update_prompt_ratings()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE prompts
  SET 
    rating_sum = COALESCE((SELECT SUM(rating) FROM prompt_ratings WHERE prompt_id = COALESCE(NEW.prompt_id, OLD.prompt_id)), 0),
    rating_count = COALESCE((SELECT COUNT(*) FROM prompt_ratings WHERE prompt_id = COALESCE(NEW.prompt_id, OLD.prompt_id)), 0)
  WHERE id = COALESCE(NEW.prompt_id, OLD.prompt_id);
  
  RETURN COALESCE(NEW, OLD);
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$function$;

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

CREATE OR REPLACE FUNCTION public.use_invite_code(invite_code text, _user_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  code_tier text;
  code_id uuid;
  current_use_count integer;
  max_use_count integer;
  code_creator_id uuid;
BEGIN
  -- Case-insensitive lookup with trimming
  SELECT id, membership_tier, use_count, max_uses, created_by 
  INTO code_id, code_tier, current_use_count, max_use_count, code_creator_id
  FROM public.invite_codes
  WHERE UPPER(TRIM(code)) = UPPER(TRIM(invite_code))
    AND is_active = true;

  IF code_id IS NULL THEN
    RAISE EXCEPTION 'Invalid or inactive invite code';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.invite_code_usage
    WHERE invite_code_id = code_id AND user_id = _user_id
  ) THEN
    RAISE EXCEPTION 'You have already used this invite code';
  END IF;

  IF current_use_count >= max_use_count THEN
    RAISE EXCEPTION 'This invite code has reached its maximum usage limit';
  END IF;

  INSERT INTO public.invite_code_usage (invite_code_id, user_id)
  VALUES (code_id, _user_id);

  UPDATE public.invite_codes
  SET 
    use_count = use_count + 1,
    used_by = CASE WHEN use_count = 0 THEN _user_id ELSE used_by END,
    used_at = CASE WHEN use_count = 0 THEN now() ELSE used_at END
  WHERE id = code_id;

  IF code_tier = 'elite' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (_user_id, 'elite_member'::app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  ELSE
    INSERT INTO public.user_roles (user_id, role)
    VALUES (_user_id, 'user'::app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
  
  -- Update referrer_affiliate_link in the new user's profile
  UPDATE public.profiles
  SET referrer_affiliate_link = (
    SELECT affiliate_link FROM public.profiles WHERE id = code_creator_id
  )
  WHERE id = _user_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.validate_invite_code(invite_code text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.invite_codes
    WHERE UPPER(TRIM(code)) = UPPER(TRIM(invite_code))
      AND is_active = true
      AND use_count < max_uses
  );
END;
$function$;

