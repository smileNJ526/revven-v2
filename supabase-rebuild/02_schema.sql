-- 02  public schema: enum, tables, views, functions, triggers, indexes, RLS policies, grants
-- Revven Supabase rebuild. Generated 2026-10-24 by replaying all 344 files in
-- supabase/migrations (plus the fixes listed in README) and dumping the result.
-- Run second. Requires 01.

--
-- PostgreSQL database dump
--

-- Dumped from database version 17.5
-- Dumped by pg_dump version 17.5

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: app_role; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.app_role AS ENUM (
    'admin',
    'user',
    'elite_member',
    'beast'
);


--
-- Name: add_owner_as_member(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.add_owner_as_member() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  INSERT INTO public.workspace_members (workspace_id, user_id, role)
  VALUES (NEW.id, NEW.owner_id, 'owner');
  RETURN NEW;
END;
$$;


--
-- Name: admin_adjust_video_credits(uuid, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_adjust_video_credits(target_user_id uuid, credit_adjustment integer) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: admin_delete_user(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_delete_user(target_user_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: admin_export_active_users(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_export_active_users(p_days integer DEFAULT 30) RETURNS TABLE(email text, display_name text, created_at timestamp with time zone, last_sign_in_at timestamp with time zone, roles text)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT
    u.email::text,
    p.display_name,
    u.created_at,
    u.last_sign_in_at,
    (SELECT string_agg(r.role::text, ', ' ORDER BY r.role::text) FROM public.user_roles r WHERE r.user_id = u.id) AS roles
  FROM auth.users u
  LEFT JOIN public.profiles p ON p.id = u.id
  WHERE u.last_sign_in_at >= now() - make_interval(days => p_days)
    AND u.email IS NOT NULL
  ORDER BY u.last_sign_in_at DESC
$$;


--
-- Name: admin_provider_spend(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_provider_spend(p_days integer DEFAULT 30) RETURNS TABLE(day date, provider text, calls bigint, users bigint, input_tokens bigint, output_tokens bigint, cost_usd numeric)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT
    (ul.created_at AT TIME ZONE 'UTC')::date AS day,
    COALESCE(NULLIF(ul.metadata->>'provider', ''), public.infer_provider(ul.model_used)) AS provider,
    count(*)::bigint AS calls,
    count(DISTINCT ul.user_id)::bigint AS users,
    COALESCE(sum(ul.input_tokens), 0)::bigint AS input_tokens,
    COALESCE(sum(ul.output_tokens), 0)::bigint AS output_tokens,
    COALESCE(sum(ul.estimated_cost_usd), 0)::numeric AS cost_usd
  FROM public.usage_logs ul
  WHERE public.has_role(auth.uid(), 'admin')
    AND ul.created_at >= now() - make_interval(days => GREATEST(p_days, 1))
  GROUP BY 1, 2
  ORDER BY 1 DESC, 7 DESC
$$;


--
-- Name: auth_users_audit_fn(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.auth_users_audit_fn() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  v_app TEXT;
  v_addr INET;
BEGIN
  BEGIN
    v_app := current_setting('application_name', true);
  EXCEPTION WHEN OTHERS THEN v_app := NULL; END;
  BEGIN
    v_addr := inet_client_addr();
  EXCEPTION WHEN OTHERS THEN v_addr := NULL; END;

  INSERT INTO public.auth_users_audit(
    event, user_id, application_name, client_addr, old_row, new_row
  )
  VALUES (
    TG_OP,
    COALESCE((CASE WHEN TG_OP = 'DELETE' THEN OLD.id ELSE NEW.id END)),
    v_app,
    v_addr,
    CASE WHEN TG_OP IN ('UPDATE','DELETE') THEN to_jsonb(OLD) END,
    CASE WHEN TG_OP IN ('UPDATE','INSERT') THEN to_jsonb(NEW) END
  );

  RETURN COALESCE(NEW, OLD);
EXCEPTION WHEN OTHERS THEN
  -- never break auth writes because of audit failures
  RETURN COALESCE(NEW, OLD);
END;
$$;


--
-- Name: auto_create_kb_on_role_grant(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.auto_create_kb_on_role_grant() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  -- Only for elite_member or beast roles
  IF NEW.role IN ('elite_member'::app_role, 'beast'::app_role) THEN
    PERFORM public.create_default_kb_for_user(NEW.user_id);
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: award_xp(uuid, integer, text, uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.award_xp(p_user_id uuid, p_amount integer, p_source_type text, p_source_id uuid DEFAULT NULL::uuid, p_description text DEFAULT NULL::text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: award_xp_on_follower_gained(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.award_xp_on_follower_gained() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  PERFORM award_xp(NEW.following_id, 3, 'follower_gained', NEW.id, 'Gained a new follower');
  PERFORM check_and_award_badges(NEW.following_id);
  RETURN NEW;
END;
$$;


--
-- Name: award_xp_on_post_comment(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.award_xp_on_post_comment() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  PERFORM award_xp(NEW.user_id, 2, 'comment_created', NEW.id, 'Left a comment');
  PERFORM check_and_award_badges(NEW.user_id);
  RETURN NEW;
END;
$$;


--
-- Name: award_xp_on_post_created(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.award_xp_on_post_created() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  PERFORM award_xp(NEW.user_id, 5, 'post_created', NEW.id, 'Created a community post');
  PERFORM check_and_award_badges(NEW.user_id);
  RETURN NEW;
END;
$$;


--
-- Name: award_xp_on_prompt_comment(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.award_xp_on_prompt_comment() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  PERFORM award_xp(NEW.user_id, 2, 'comment_created', NEW.id, 'Left a prompt comment');
  PERFORM check_and_award_badges(NEW.user_id);
  RETURN NEW;
END;
$$;


--
-- Name: award_xp_on_prompt_shared(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.award_xp_on_prompt_shared() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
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


--
-- Name: award_xp_on_rating_received(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.award_xp_on_rating_received() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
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


--
-- Name: award_xp_on_reply_created(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.award_xp_on_reply_created() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  PERFORM award_xp(NEW.user_id, 3, 'reply_created', NEW.id, 'Posted a forum reply');
  PERFORM check_and_award_badges(NEW.user_id);
  RETURN NEW;
END;
$$;


--
-- Name: award_xp_on_thread_created(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.award_xp_on_thread_created() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  PERFORM award_xp(NEW.user_id, 10, 'thread_created', NEW.id, 'Created a forum thread');
  PERFORM check_and_award_badges(NEW.user_id);
  RETURN NEW;
END;
$$;


--
-- Name: calculate_level_from_xp(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.calculate_level_from_xp(xp integer) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: change_user_tier(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.change_user_tier(target_user_id uuid, new_tier text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: check_and_award_badges(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.check_and_award_badges(p_user_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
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


--
-- Name: check_gamma_quota(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.check_gamma_quota(p_user_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: check_storage_infrastructure(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.check_storage_infrastructure() RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: cleanup_deleted_conversations(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cleanup_deleted_conversations() RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  DELETE FROM public.conversations
  WHERE deleted_at IS NOT NULL
  AND deleted_at < NOW() - INTERVAL '30 days';
END;
$$;


--
-- Name: cleanup_expired_video_jobs(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cleanup_expired_video_jobs() RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: cleanup_old_chat_jobs(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cleanup_old_chat_jobs() RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  DELETE FROM public.chat_jobs
  WHERE status = 'completed'
    AND created_at < now() - interval '2 days';

  DELETE FROM public.chat_jobs
  WHERE status IN ('failed', 'timeout', 'recovered')
    AND created_at < now() - interval '7 days';
END;
$$;


--
-- Name: cleanup_old_usage_logs(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cleanup_old_usage_logs() RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  DELETE FROM public.usage_logs
  WHERE created_at < now() - interval '30 days';
END;
$$;


--
-- Name: cleanup_stale_chat_jobs(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cleanup_stale_chat_jobs() RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: complete_elite_signup(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.complete_elite_signup(_user_id uuid, _invite_code text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: complete_elite_signup(uuid, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.complete_elite_signup(_user_id uuid, _invite_code text, _signup_source text DEFAULT 'infinity'::text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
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
$$;


--
-- Name: consume_video_credit(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.consume_video_credit(p_user_id uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_rows integer;
BEGIN
  UPDATE public.user_video_plans
    SET video_credits = video_credits - 1,
        updated_at = now()
  WHERE user_id = p_user_id
    AND COALESCE(video_credits, 0) > 0;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RETURN v_rows > 0;
END;
$$;


--
-- Name: create_default_kb_for_user(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.create_default_kb_for_user(_user_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: create_elite_invite_code_for_new_user(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.create_elite_invite_code_for_new_user(_user_id uuid, _code text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: create_kb_for_completed_brand_voice(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.create_kb_for_completed_brand_voice() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: decrement_user_invites(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.decrement_user_invites() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: fsaos_backfill_user(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fsaos_backfill_user(p_uid uuid) RETURNS TABLE(kind text, sent bigint)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $_$
DECLARE
  v_run_id bigint;
  v_started timestamptz := clock_timestamp();
  v_total bigint := 0;
  v_counts jsonb := '{}'::jsonb;
  v_attr   jsonb := '{}'::jsonb;
  v_c bigint; v_match bigint; v_mism bigint; v_fk bigint;
  v_l1 text[] := ARRAY[
    'profiles','user_roles','brand_voices','campaigns','chat_memory',
    'coloring_book_projects','competitors','content_calendar_projects',
    'content_calendars','conversations','custom_categories','ebook_projects',
    'email_projects','email_sequences','funnel_blueprint_projects',
    'gamma_generations','image_packs','improvement_tracking','knowledge_bases',
    'landing_page_projects','lead_magnet_projects','music_tracks','my_emails',
    'newsletter_projects','persona_projects','remembered_messages',
    'scraper_projects','tool_conversations','trained_loras','user_gamma_plans',
    'user_goals','user_images','user_subscriptions','user_video_plans',
    'user_videos','vsl_projects','youtube_script_projects'
  ];
  v_l2 text[][] := ARRAY[
    ['brand_voice_responses','brand_voice_id','brand_voices'],
    ['campaign_emails','campaign_id','campaigns'],
    ['messages','conversation_id','conversations'],
    ['tool_messages','conversation_id','tool_conversations'],
    ['competitor_emails','competitor_id','competitors'],
    ['competitor_funnel_pages','competitor_id','competitors'],
    ['competitor_optin_page_analysis','competitor_id','competitors'],
    ['offers','competitor_id','competitors'],
    ['funnel_blueprint_sections','project_id','funnel_blueprint_projects'],
    ['knowledge_base_documents','kb_id','knowledge_bases'],
    ['pack_items','pack_id','image_packs'],
    ['sequence_emails','sequence_id','email_sequences']
  ];
  v_l3 text[][] := ARRAY[
    ['competitor_email_analysis','email_id','competitor_emails','competitor_id','competitors'],
    ['my_email_analysis','my_email_id','my_emails','user_id','__user__'],
    ['email_comparisons','my_email_id','my_emails','user_id','__user__'],
    ['landing_page_analysis','email_id','my_emails','user_id','__user__'],
    ['offer_emails','offer_id','offers','competitor_id','competitors']
  ];
  t text; fk text; parent text; parent_fk text; gp text;
  i int;
BEGIN
  INSERT INTO public.fsaos_backfill_run(user_id) VALUES (p_uid) RETURNING id INTO v_run_id;

  -- L1: record's own user_id is authoritative. attributed_uid = p_uid.
  FOR i IN 1 .. array_length(v_l1,1) LOOP
    t := v_l1[i];
    IF t = 'profiles' THEN
      EXECUTE format(
        $q$ WITH x AS (SELECT r.id AS emitted_uid, to_jsonb(r) AS row FROM public.profiles r WHERE r.id = $1)
            SELECT count(public.fsaos_enqueue_row(%L, x.emitted_uid, x.row)),
                   count(*) FILTER (WHERE x.emitted_uid = $1),
                   count(*) FILTER (WHERE x.emitted_uid <> $1)
              FROM x $q$, t)
        INTO v_c, v_match, v_mism USING p_uid;
      v_fk := 0;
    ELSE
      EXECUTE format(
        $q$ WITH x AS (SELECT r.user_id AS emitted_uid, to_jsonb(r) AS row FROM public.%I r WHERE r.user_id = $1)
            SELECT count(public.fsaos_enqueue_row(%L, x.emitted_uid, x.row)),
                   count(*) FILTER (WHERE x.emitted_uid = $1),
                   count(*) FILTER (WHERE x.emitted_uid IS DISTINCT FROM $1)
              FROM x $q$, t, t)
        INTO v_c, v_match, v_mism USING p_uid;
      v_fk := 0;
    END IF;
    v_counts := v_counts || jsonb_build_object(t, v_c);
    v_attr := v_attr || jsonb_build_object(t, jsonb_build_object(
      'source','self','matches',v_match,'mismatches',v_mism,'fk_attributed',v_fk));
    v_total := v_total + v_c;
  END LOOP;

  -- L2: no user_id on children — attribute via immediate parent (schema demands).
  FOR i IN 1 .. array_length(v_l2,1) LOOP
    t := v_l2[i][1]; fk := v_l2[i][2]; parent := v_l2[i][3];
    EXECUTE format(
      $q$ WITH x AS (
            SELECT p.user_id AS emitted_uid, to_jsonb(c) AS row
            FROM public.%I c
            JOIN public.%I p ON c.%I = p.id
            WHERE p.user_id = $1)
          SELECT count(public.fsaos_enqueue_row(%L, x.emitted_uid, x.row)),
                 count(*) FILTER (WHERE x.emitted_uid = $1),
                 count(*) FILTER (WHERE x.emitted_uid IS DISTINCT FROM $1)
            FROM x $q$, t, parent, fk, t)
      INTO v_c, v_match, v_mism USING p_uid;
    v_counts := v_counts || jsonb_build_object(t, v_c);
    v_attr := v_attr || jsonb_build_object(t, jsonb_build_object(
      'source','fk:'||parent,'matches',v_match,'mismatches',v_mism,'fk_attributed',v_c));
    v_total := v_total + v_c;
  END LOOP;

  -- L3: attribute via grandparent chain (schema demands).
  FOR i IN 1 .. array_length(v_l3,1) LOOP
    t := v_l3[i][1]; fk := v_l3[i][2]; parent := v_l3[i][3];
    parent_fk := v_l3[i][4]; gp := v_l3[i][5];
    IF gp = '__user__' THEN
      EXECUTE format(
        $q$ WITH x AS (
              SELECT p.user_id AS emitted_uid, to_jsonb(c) AS row FROM public.%I c
              JOIN public.%I p ON c.%I = p.id
              WHERE p.user_id = $1)
            SELECT count(public.fsaos_enqueue_row(%L, x.emitted_uid, x.row)),
                   count(*) FILTER (WHERE x.emitted_uid = $1),
                   count(*) FILTER (WHERE x.emitted_uid IS DISTINCT FROM $1)
              FROM x $q$, t, parent, fk, t)
        INTO v_c, v_match, v_mism USING p_uid;
      v_attr := v_attr || jsonb_build_object(t, jsonb_build_object(
        'source','fk:'||parent,'matches',v_match,'mismatches',v_mism,'fk_attributed',v_c));
    ELSE
      EXECUTE format(
        $q$ WITH x AS (
              SELECT gp.user_id AS emitted_uid, to_jsonb(c) AS row FROM public.%I c
              JOIN public.%I p  ON c.%I = p.id
              JOIN public.%I gp ON p.%I = gp.id
              WHERE gp.user_id = $1)
            SELECT count(public.fsaos_enqueue_row(%L, x.emitted_uid, x.row)),
                   count(*) FILTER (WHERE x.emitted_uid = $1),
                   count(*) FILTER (WHERE x.emitted_uid IS DISTINCT FROM $1)
              FROM x $q$, t, parent, fk, gp, parent_fk, t)
        INTO v_c, v_match, v_mism USING p_uid;
      v_attr := v_attr || jsonb_build_object(t, jsonb_build_object(
        'source','fk:'||parent||'->'||gp,'matches',v_match,'mismatches',v_mism,'fk_attributed',v_c));
    END IF;
    v_counts := v_counts || jsonb_build_object(t, v_c);
    v_total := v_total + v_c;
  END LOOP;

  UPDATE public.fsaos_backfill_run
     SET finished_at = clock_timestamp(),
         duration_ms = (EXTRACT(EPOCH FROM (clock_timestamp() - v_started))*1000)::bigint,
         layer_counts = v_counts,
         attribution_summary = v_attr,
         total_rows = v_total,
         status = 'done'
   WHERE id = v_run_id;

  RETURN QUERY SELECT k, (v_counts->>k)::bigint FROM jsonb_object_keys(v_counts) k;
END $_$;


--
-- Name: fsaos_build_url(text, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fsaos_build_url(p_table text, p_rec jsonb) RETURNS text
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_template text; v_idcol text; v_idval text;
BEGIN
  IF p_rec IS NULL THEN RETURN NULL; END IF;
  SELECT url_template, id_column INTO v_template, v_idcol
    FROM public.fsaos_url_map
   WHERE table_name = p_table AND is_active = true;
  IF v_template IS NULL THEN RETURN NULL; END IF;
  v_idval := p_rec ->> v_idcol;
  IF v_idval IS NULL THEN RETURN NULL; END IF;
  RETURN replace(v_template, '{id}', v_idval);
END $$;


--
-- Name: fsaos_dlq_replay_one_user(uuid, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fsaos_dlq_replay_one_user(p_uid uuid, p_limit integer DEFAULT 200) RETURNS TABLE(replayed bigint, remaining bigint)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  v_replayed BIGINT := 0;
  r RECORD;
BEGIN
  FOR r IN
    SELECT d.id, d.payload
    FROM public.fsaos_ingest_dlq d
    WHERE d.payload::text LIKE '%' || p_uid::text || '%'
    ORDER BY d.id
    LIMIT p_limit
  LOOP
    IF public.fsaos_dlq_resolve_uid(r.payload) = p_uid THEN
      PERFORM pgmq.send('fsaos_ingest',
        jsonb_build_object('payload', r.payload, 'attempts', 0));
      v_replayed := v_replayed + 1;
    END IF;
    DELETE FROM public.fsaos_ingest_dlq WHERE id = r.id;
  END LOOP;

  RETURN QUERY
  SELECT v_replayed,
         (SELECT count(*) FROM public.fsaos_ingest_dlq d
          WHERE d.payload::text LIKE '%' || p_uid::text || '%');
END;
$$;


--
-- Name: fsaos_dlq_replay_scoped(uuid[], integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fsaos_dlq_replay_scoped(p_uids uuid[], p_limit integer DEFAULT 100000) RETURNS TABLE(replayed bigint, scanned bigint)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  v_replayed BIGINT := 0;
  v_scanned  BIGINT := 0;
  r RECORD;
  v_uid UUID;
BEGIN
  FOR r IN
    SELECT id, payload
    FROM public.fsaos_ingest_dlq
    ORDER BY id
    LIMIT p_limit
  LOOP
    v_scanned := v_scanned + 1;
    v_uid := public.fsaos_dlq_resolve_uid(r.payload);
    IF v_uid IS NOT NULL AND v_uid = ANY(p_uids) THEN
      PERFORM pgmq.send('fsaos_ingest',
        jsonb_build_object('payload', r.payload, 'attempts', 0));
      DELETE FROM public.fsaos_ingest_dlq WHERE id = r.id;
      v_replayed := v_replayed + 1;
    END IF;
  END LOOP;

  RETURN QUERY SELECT v_replayed, v_scanned;
END;
$$;


--
-- Name: fsaos_dlq_resolve_uid(jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fsaos_dlq_resolve_uid(p_payload jsonb) RETURNS uuid
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  v_table TEXT := p_payload->>'source_table';
  v_rec   JSONB := COALESCE(p_payload->'record', p_payload->'old_record');
  v_uid   UUID;
BEGIN
  IF v_rec IS NULL THEN RETURN NULL; END IF;

  BEGIN v_uid := NULLIF(p_payload->>'user_id','')::uuid;
  EXCEPTION WHEN OTHERS THEN v_uid := NULL; END;
  IF v_uid IS NOT NULL THEN RETURN v_uid; END IF;

  BEGIN v_uid := NULLIF(v_rec->>'user_id','')::uuid;
  EXCEPTION WHEN OTHERS THEN v_uid := NULL; END;
  IF v_uid IS NOT NULL THEN RETURN v_uid; END IF;

  IF v_table = 'messages' THEN
    SELECT c.user_id INTO v_uid FROM public.conversations c
    WHERE c.id = NULLIF(v_rec->>'conversation_id','')::uuid;
    RETURN v_uid;
  ELSIF v_table = 'tool_messages' THEN
    SELECT tc.user_id INTO v_uid FROM public.tool_conversations tc
    WHERE tc.id = NULLIF(v_rec->>'conversation_id','')::uuid;
    RETURN v_uid;
  ELSIF v_table = 'competitor_emails' THEN
    SELECT c.user_id INTO v_uid FROM public.competitors c
    WHERE c.id = NULLIF(v_rec->>'competitor_id','')::uuid;
    RETURN v_uid;
  ELSIF v_table = 'competitor_email_analysis' THEN
    SELECT c.user_id INTO v_uid FROM public.competitor_emails ce
    JOIN public.competitors c ON c.id = ce.competitor_id
    WHERE ce.id = NULLIF(v_rec->>'email_id','')::uuid;
    RETURN v_uid;
  ELSIF v_table IN ('competitor_funnel_pages','competitor_optin_page_analysis') THEN
    SELECT c.user_id INTO v_uid FROM public.competitors c
    WHERE c.id = NULLIF(v_rec->>'competitor_id','')::uuid;
    RETURN v_uid;
  ELSIF v_table = 'knowledge_base_documents' THEN
    SELECT kb.user_id INTO v_uid FROM public.knowledge_bases kb
    WHERE kb.id = NULLIF(v_rec->>'kb_id','')::uuid;
    RETURN v_uid;
  ELSIF v_table = 'knowledge_base_chunks' THEN
    SELECT kb.user_id INTO v_uid
    FROM public.knowledge_base_documents d
    JOIN public.knowledge_bases kb ON kb.id = d.kb_id
    WHERE d.id = NULLIF(v_rec->>'document_id','')::uuid;
    RETURN v_uid;
  ELSIF v_table = 'brand_voice_responses' THEN
    SELECT bv.user_id INTO v_uid FROM public.brand_voices bv
    WHERE bv.id = NULLIF(v_rec->>'brand_voice_id','')::uuid;
    RETURN v_uid;
  ELSIF v_table = 'chat_memory' THEN
    SELECT c.user_id INTO v_uid FROM public.conversations c
    WHERE c.id = NULLIF(v_rec->>'conversation_id','')::uuid;
    RETURN v_uid;
  ELSIF v_table = 'funnel_blueprint_sections' THEN
    SELECT p.user_id INTO v_uid FROM public.funnel_blueprint_projects p
    WHERE p.id = NULLIF(v_rec->>'project_id','')::uuid;
    RETURN v_uid;
  ELSIF v_table = 'pack_items' THEN
    SELECT ip.user_id INTO v_uid FROM public.image_packs ip
    WHERE ip.id = NULLIF(v_rec->>'pack_id','')::uuid;
    RETURN v_uid;
  ELSIF v_table IN ('users','profiles') THEN
    RETURN NULLIF(v_rec->>'id','')::uuid;
  END IF;

  RETURN NULL;
END;
$$;


--
-- Name: fsaos_drift_probe(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fsaos_drift_probe() RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
DECLARE v_url text; v_secret text; v_unattached text[];
BEGIN
  SELECT value INTO v_url FROM public.fsaos_ingest_config WHERE key='gateway_url';
  SELECT decrypted_secret INTO v_secret FROM vault.decrypted_secrets WHERE name='fsaos_app_secret';
  IF v_url LIKE '%REPLACE_%' OR v_secret IS NULL THEN RETURN; END IF;
  SELECT array_agg(t.table_name) INTO v_unattached
  FROM information_schema.tables t
  WHERE t.table_schema='public' AND t.table_type='BASE TABLE'
    AND t.table_name NOT IN ('fsaos_ingest_config','fsaos_ingest_dlq')
    AND t.table_name NOT LIKE 'pgmq%'
    AND NOT EXISTS (SELECT 1 FROM pg_trigger tr JOIN pg_class c ON c.oid=tr.tgrelid
                    WHERE c.relname=t.table_name AND tr.tgname='fsaos_row_signal_trg');
  IF v_unattached IS NOT NULL THEN
    PERFORM net.http_post(url := v_url,
      body := jsonb_build_object('source','revven-classic','signal','drift_probe',
                                 'unattached_tables', v_unattached, 'emitted_at', now()),
      headers := jsonb_build_object('Content-Type','application/json',
                                    'Authorization', 'Bearer ' || v_secret));
  END IF;
END $$;


--
-- Name: fsaos_emit_lifecycle_unqualified(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fsaos_emit_lifecycle_unqualified(p_uid uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  v_user_rec jsonb;
  v_profile_rec jsonb;
BEGIN
  -- Build auth.users record explicitly guaranteeing email is present, emitted under unqualified 'users'
  SELECT jsonb_build_object(
    'id', au.id::text,
    'email', au.email,
    'phone', au.phone,
    'created_at', au.created_at,
    'updated_at', au.updated_at,
    'last_sign_in_at', au.last_sign_in_at,
    'email_confirmed_at', au.email_confirmed_at,
    'raw_user_meta_data', au.raw_user_meta_data,
    'raw_app_meta_data', au.raw_app_meta_data,
    'role', au.role,
    'aud', au.aud
  )
  INTO v_user_rec
  FROM auth.users au
  WHERE au.id = p_uid AND au.email IS NOT NULL AND au.email <> '';

  IF v_user_rec IS NULL THEN
    RETURN false;
  END IF;

  PERFORM public.fsaos_enqueue_row('users', p_uid, v_user_rec);

  -- Build profiles record explicitly with email + name fields
  SELECT jsonb_build_object(
    'id', p.id::text,
    'email', COALESCE(NULLIF(p.email, ''), v_user_rec->>'email'),
    'display_name', p.display_name,
    'avatar_url', p.avatar_url,
    'created_at', p.created_at,
    'affiliate_link', p.affiliate_link,
    'signup_source', p.signup_source
  )
  INTO v_profile_rec
  FROM public.profiles p
  WHERE p.id = p_uid;

  IF v_profile_rec IS NULL THEN
    -- Synthesize a minimal profile record if none exists locally
    v_profile_rec := jsonb_build_object(
      'id', p_uid::text,
      'email', v_user_rec->>'email',
      'display_name', split_part(v_user_rec->>'email', '@', 1),
      'created_at', v_user_rec->>'created_at'
    );
  END IF;

  PERFORM public.fsaos_enqueue_row('profiles', p_uid, v_profile_rec);

  RETURN true;
END;
$$;


--
-- Name: fsaos_enqueue_auth_user(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fsaos_enqueue_auth_user(p_uid uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  v_rec jsonb;
BEGIN
  SELECT to_jsonb(au)
       - 'encrypted_password' - 'confirmation_token' - 'recovery_token'
       - 'email_change_token_new' - 'email_change_token_current'
       - 'phone_change_token' - 'reauthentication_token'
    INTO v_rec
  FROM auth.users au
  WHERE au.id = p_uid;

  IF v_rec IS NULL THEN
    RETURN false;
  END IF;

  PERFORM public.fsaos_enqueue_row('auth.users', p_uid, v_rec);
  RETURN true;
END;
$$;


--
-- Name: fsaos_enqueue_row(text, uuid, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fsaos_enqueue_row(p_table text, p_user_id uuid, p_record jsonb) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_payload jsonb; v_rec jsonb; v_url text;
BEGIN
  v_rec := p_record - 'embedding' - 'embedding_model';
  v_url := public.fsaos_build_url(p_table, v_rec);
  IF v_url IS NOT NULL THEN
    v_rec := v_rec || jsonb_build_object('url', v_url);
  END IF;

  v_payload := jsonb_build_object(
    'source','revven-classic',
    'source_table', p_table,
    'verb','insert',
    'user_id', p_user_id::text,
    'record', v_rec,
    'old_record', NULL,
    'emitted_at', clock_timestamp()
  );
  PERFORM pgmq.send('fsaos_ingest', jsonb_build_object(
    'payload', v_payload, 'request_id', NULL, 'attempts', 0, 'sent_at', now()
  ));
END $$;


--
-- Name: fsaos_ingest_sweep(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fsaos_ingest_sweep() RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  m record; v_status int; v_max int; v_grace int;
  v_url text; v_secret text; v_new_req bigint; v_attempts int;
  v_payload jsonb; v_wrapped jsonb;
  v_body text; v_body_json jsonb; v_body_retryable boolean;
  v_batch_size constant int := 500;
  v_max_batches constant int := 3;
  v_vt constant int := 60;
  v_batch_idx int := 0;
  v_batch_rows int;
BEGIN
  IF NOT pg_try_advisory_xact_lock(hashtext('fsaos_ingest_sweep')) THEN
    RETURN;
  END IF;

  SELECT value::int INTO v_max   FROM public.fsaos_ingest_config WHERE key='max_attempts';
  SELECT value::int INTO v_grace FROM public.fsaos_ingest_config WHERE key='confirm_grace_seconds';
  SELECT value INTO v_url FROM public.fsaos_ingest_config WHERE key='gateway_url';
  SELECT decrypted_secret INTO v_secret FROM vault.decrypted_secrets WHERE name='fsaos_app_secret';

  IF v_url LIKE '%REPLACE_%' OR v_secret IS NULL THEN
    RETURN;
  END IF;

  WHILE v_batch_idx < v_max_batches LOOP
    v_batch_idx := v_batch_idx + 1;
    v_batch_rows := 0;

    FOR m IN SELECT * FROM pgmq.read('fsaos_ingest', v_vt, v_batch_size) LOOP
      v_batch_rows := v_batch_rows + 1;

      IF m.message ? 'payload' THEN
        v_wrapped := m.message;
        v_payload := m.message->'payload';
      ELSE
        v_wrapped := jsonb_build_object(
          'payload', m.message,
          'request_id', NULL,
          'attempts', 0,
          'sent_at', now()
        );
        v_payload := m.message;
      END IF;

      IF v_payload IS NULL OR jsonb_typeof(v_payload) <> 'object'
         OR NOT (v_payload ? 'source_table') THEN
        INSERT INTO public.fsaos_ingest_dlq (attempts, last_status, payload)
        VALUES (COALESCE((v_wrapped->>'attempts')::int, 0), NULL,
                jsonb_build_object('reason','malformed_no_source_table','raw',m.message));
        PERFORM pgmq.archive('fsaos_ingest', m.msg_id);
        INSERT INTO public.fsaos_ingest_config (key, value)
        VALUES ('dropped_malformed_count', '1')
        ON CONFLICT (key) DO UPDATE SET value = ((public.fsaos_ingest_config.value)::int + 1)::text;
        CONTINUE;
      END IF;

      v_status := NULL;
      v_body := NULL;
      v_body_json := NULL;
      v_body_retryable := false;
      IF (v_wrapped->>'request_id') IS NOT NULL THEN
        SELECT status_code, content::text INTO v_status, v_body
          FROM net._http_response
         WHERE id = (v_wrapped->>'request_id')::bigint;

        IF v_body IS NOT NULL THEN
          BEGIN
            v_body_json := v_body::jsonb;
          EXCEPTION WHEN others THEN
            v_body_json := NULL;
          END;
          IF v_body_json IS NOT NULL THEN
            v_body_retryable :=
              (v_body_json->>'retryable')::boolean IS TRUE
              OR (v_body_json->>'success')::boolean IS FALSE
              OR upper(COALESCE(v_body_json->>'error','')) = 'PROVISION_IN_PROGRESS'
              OR upper(COALESCE(v_body_json->>'code','')) = 'PROVISION_IN_PROGRESS';
          END IF;
        END IF;
      END IF;

      IF v_status BETWEEN 200 AND 299 AND NOT v_body_retryable THEN
        PERFORM pgmq.archive('fsaos_ingest', m.msg_id);

      ELSIF v_status IN (429, 503) OR v_body_retryable THEN
        PERFORM pgmq.send('fsaos_ingest', jsonb_build_object(
          'payload', v_payload, 'request_id', NULL,
          'attempts', GREATEST(COALESCE((v_wrapped->>'attempts')::int, 1) - 1, 0),
          'sent_at', now()));
        PERFORM pgmq.archive('fsaos_ingest', m.msg_id);

      ELSIF v_status IS NULL
            AND (v_wrapped->>'sent_at') IS NOT NULL
            AND (v_wrapped->>'sent_at')::timestamptz > now() - make_interval(secs => v_grace) THEN
        NULL;

      ELSE
        v_attempts := COALESCE((v_wrapped->>'attempts')::int, 0);
        IF v_attempts >= v_max THEN
          INSERT INTO public.fsaos_ingest_dlq (attempts, last_status, payload)
          VALUES (v_attempts, v_status, v_payload);
          PERFORM pgmq.archive('fsaos_ingest', m.msg_id);
        ELSE
          v_new_req := net.http_post(
            url := v_url, body := v_payload,
            headers := jsonb_build_object('Content-Type','application/json',
                                          'Authorization','Bearer ' || v_secret),
            timeout_milliseconds := 60000);
          PERFORM pgmq.send('fsaos_ingest', jsonb_build_object(
            'payload', v_payload, 'request_id', v_new_req,
            'attempts', v_attempts + 1, 'sent_at', now()));
          PERFORM pgmq.archive('fsaos_ingest', m.msg_id);
        END IF;
      END IF;
    END LOOP;

    EXIT WHEN v_batch_rows = 0;
  END LOOP;
END;
$$;


--
-- Name: fsaos_lifecycle_watchdog(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fsaos_lifecycle_watchdog() RETURNS TABLE(replayed bigint, sweep_calls integer, queue_depth bigint, dlq_lifecycle_remaining bigint)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  v_since timestamptz := '2026-07-28 04:00:00+00'::timestamptz;
  v_replayed bigint := 0;
  v_depth bigint := 0;
  v_remaining bigint := 0;
  v_i int;
BEGIN
  IF NOT pg_try_advisory_xact_lock(hashtext('fsaos_lifecycle_watchdog')) THEN
    RETURN QUERY SELECT 0::bigint, 0::integer, NULL::bigint, NULL::bigint;
    RETURN;
  END IF;

  WITH pick AS (
    SELECT DISTINCT ON (payload->>'source_table', COALESCE(payload->>'user_id', payload->'record'->>'id'))
      id,
      payload
    FROM public.fsaos_ingest_dlq
    WHERE failed_at >= v_since
      AND payload->>'verb' = 'insert'
      AND payload->>'source_table' IN ('users','profiles')
    ORDER BY payload->>'source_table', COALESCE(payload->>'user_id', payload->'record'->>'id'), id DESC
  ), sent AS (
    SELECT
      id,
      pgmq.send('fsaos_ingest', jsonb_build_object(
        'payload', payload,
        'request_id', NULL,
        'attempts', 0,
        'sent_at', now()
      )) AS msg_id
    FROM pick
  ), del AS (
    DELETE FROM public.fsaos_ingest_dlq d
    USING pick
    WHERE d.id = pick.id
    RETURNING d.id
  )
  SELECT count(*) INTO v_replayed FROM del;

  FOR v_i IN 1..3 LOOP
    PERFORM public.fsaos_ingest_sweep();
  END LOOP;

  SELECT count(*) INTO v_depth FROM pgmq.q_fsaos_ingest;

  SELECT count(*) INTO v_remaining
  FROM public.fsaos_ingest_dlq
  WHERE failed_at >= v_since
    AND payload->>'verb' = 'insert'
    AND payload->>'source_table' IN ('users','profiles');

  RETURN QUERY SELECT v_replayed, 3, v_depth, v_remaining;
END;
$$;


--
-- Name: fsaos_purge_batch(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fsaos_purge_batch(p_limit integer DEFAULT 20000) RETURNS bigint
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pgmq'
    AS $$
DECLARE
  moved bigint;
BEGIN
  WITH pick AS (
    SELECT msg_id
    FROM pgmq.q_fsaos_ingest
    WHERE message->'payload'->>'source_table' NOT IN ('auth.users','public.profiles')
    ORDER BY msg_id
    LIMIT p_limit
  ),
  del AS (
    DELETE FROM pgmq.q_fsaos_ingest q
    USING pick
    WHERE q.msg_id = pick.msg_id
    RETURNING q.msg_id, q.read_ct, q.enqueued_at, q.vt, q.message
  ),
  ins AS (
    INSERT INTO pgmq.a_fsaos_ingest (msg_id, read_ct, enqueued_at, archived_at, vt, message)
    SELECT msg_id, read_ct, enqueued_at, now(), vt, message FROM del
    RETURNING 1
  )
  SELECT count(*) INTO moved FROM ins;
  RETURN moved;
END $$;


--
-- Name: fsaos_purge_pending(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fsaos_purge_pending() RETURNS bigint
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  v_count bigint := 0;
  m record;
BEGIN
  FOR m IN SELECT * FROM pgmq.read('fsaos_ingest', 30, 1000) LOOP
    PERFORM pgmq.archive('fsaos_ingest', m.msg_id);
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END;
$$;


--
-- Name: fsaos_queue_depth(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fsaos_queue_depth() RETURNS TABLE(queue_length bigint, total_messages bigint)
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO 'public', 'pgmq'
    AS $$
  SELECT queue_length, total_messages FROM pgmq.metrics('fsaos_ingest');
$$;


--
-- Name: fsaos_queue_metrics(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fsaos_queue_metrics() RETURNS SETOF pgmq.metrics_result
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
  SELECT * FROM pgmq.metrics('fsaos_ingest');
$$;


--
-- Name: fsaos_replay_dlq_batch(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fsaos_replay_dlq_batch(p_batch integer DEFAULT 200) RETURNS TABLE(replayed bigint)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
BEGIN
  RETURN QUERY
  WITH pick AS (
    SELECT id, payload FROM public.fsaos_ingest_dlq
    WHERE payload IS NOT NULL AND jsonb_typeof(payload) = 'object'
      AND payload ? 'source_table'
    ORDER BY
      CASE
        WHEN payload->>'source_table' IN ('users','profiles') THEN 0
        WHEN payload->>'user_id' IS NOT NULL THEN 1
        ELSE 2
      END,
      failed_at
    LIMIT p_batch
    FOR UPDATE SKIP LOCKED
  ), enq AS (
    SELECT p.id, pgmq.send('fsaos_ingest', jsonb_build_object(
      'payload', p.payload, 'request_id', NULL,
      'attempts', 0, 'sent_at', now())) FROM pick p
  )
  DELETE FROM public.fsaos_ingest_dlq d USING pick p WHERE d.id = p.id
  RETURNING 1::bigint;
END $$;


--
-- Name: fsaos_row_signal(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fsaos_row_signal() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_rec jsonb; v_old jsonb; v_user_id text;
  v_payload jsonb; v_req_id bigint;
  v_url text; v_secret text;
  v_map_key text; v_deep_url text; v_old_deep_url text;
BEGIN
  IF TG_TABLE_SCHEMA = 'auth' AND TG_TABLE_NAME = 'users' THEN
    v_rec := jsonb_build_object(
      'id',                 to_jsonb(NEW)->>'id',
      'email',              to_jsonb(NEW)->>'email',
      'created_at',         to_jsonb(NEW)->>'created_at',
      'updated_at',         to_jsonb(NEW)->>'updated_at',
      'last_sign_in_at',    to_jsonb(NEW)->>'last_sign_in_at',
      'full_name',          to_jsonb(NEW)->'raw_user_meta_data'->>'full_name'
    );
    IF TG_OP = 'UPDATE' THEN
      v_old := jsonb_build_object(
        'id',              to_jsonb(OLD)->>'id',
        'email',           to_jsonb(OLD)->>'email',
        'created_at',      to_jsonb(OLD)->>'created_at',
        'updated_at',      to_jsonb(OLD)->>'updated_at',
        'last_sign_in_at', to_jsonb(OLD)->>'last_sign_in_at',
        'full_name',       to_jsonb(OLD)->'raw_user_meta_data'->>'full_name'
      );
    ELSE
      v_old := NULL;
    END IF;
    v_user_id := v_rec->>'id';
    v_map_key := 'users';
  ELSE
    v_rec := to_jsonb(COALESCE(NEW, OLD)) - 'embedding' - 'embedding_model';
    v_old := CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(OLD) - 'embedding' - 'embedding_model' ELSE NULL END;
    v_user_id := CASE WHEN v_rec ? 'user_id' THEN v_rec->>'user_id' ELSE NULL END;
    v_map_key := TG_TABLE_NAME;
  END IF;

  -- Inject deep-link URL
  v_deep_url := public.fsaos_build_url(v_map_key, v_rec);
  IF v_deep_url IS NOT NULL AND v_rec IS NOT NULL THEN
    v_rec := v_rec || jsonb_build_object('url', v_deep_url);
  END IF;
  IF v_old IS NOT NULL THEN
    v_old_deep_url := public.fsaos_build_url(v_map_key, v_old);
    IF v_old_deep_url IS NOT NULL THEN
      v_old := v_old || jsonb_build_object('url', v_old_deep_url);
    END IF;
  END IF;

  v_payload := jsonb_build_object(
    'source',       'revven-classic',
    'source_table', TG_TABLE_NAME,
    'verb',         lower(TG_OP),
    'user_id',      v_user_id,
    'record',       CASE WHEN TG_OP = 'DELETE' THEN NULL ELSE v_rec END,
    'old_record',   CASE WHEN TG_OP = 'DELETE' THEN jsonb_build_object('id', v_rec->>'id', 'url', v_deep_url)
                         ELSE v_old END,
    'emitted_at',   clock_timestamp()
  );

  SELECT value INTO v_url FROM public.fsaos_ingest_config WHERE key='gateway_url';
  SELECT decrypted_secret INTO v_secret FROM vault.decrypted_secrets WHERE name='fsaos_app_secret';

  IF v_url LIKE '%REPLACE_%' OR v_secret IS NULL THEN
    PERFORM pgmq.send('fsaos_ingest', jsonb_build_object(
      'payload', v_payload, 'request_id', NULL, 'attempts', 0, 'sent_at', now()));
    RETURN COALESCE(NEW, OLD);
  END IF;

  v_req_id := net.http_post(
    url     := v_url,
    body    := v_payload,
    headers := jsonb_build_object('Content-Type','application/json',
                                  'Authorization', 'Bearer ' || v_secret),
    timeout_milliseconds := 15000
  );

  PERFORM pgmq.send('fsaos_ingest', jsonb_build_object(
    'payload', v_payload, 'request_id', v_req_id,
    'attempts', 1, 'sent_at', now()
  ));

  RETURN COALESCE(NEW, OLD);
EXCEPTION WHEN OTHERS THEN
  BEGIN
    PERFORM pgmq.send('fsaos_ingest', jsonb_build_object(
      'payload', v_payload, 'request_id', NULL, 'attempts', 0, 'sent_at', now()));
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'fsaos_row_signal: event on % DROPPED (send and enqueue both failed: %)', TG_TABLE_NAME, SQLERRM;
  END;
  RETURN COALESCE(NEW, OLD);
END $$;


--
-- Name: generate_landing_page_slug(text, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.generate_landing_page_slug(business_name text, project_id uuid) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: get_affiliate_link_by_invite_code(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_affiliate_link_by_invite_code(invite_code_param text) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: get_affiliate_link_by_user_id(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_affiliate_link_by_user_id(_user_id uuid) RETURNS text
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT affiliate_link FROM public.profiles WHERE id = _user_id;
$$;


--
-- Name: get_all_users_for_admin(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_all_users_for_admin() RETURNS TABLE(id uuid, email text, display_name text, created_at timestamp with time zone, total_prompts_transformed integer)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: get_column_types(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_column_types(table_name text) RETURNS TABLE(column_name text, data_type text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: get_generated_columns(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_generated_columns(table_name text) RETURNS TABLE(column_name text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: get_my_video_credits(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_my_video_credits() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_unlimited boolean := false;
  v_limit integer;
  v_purchased integer;
  v_gen integer := 0;
  v_refund integer := 0;
  v_net integer := 0;
  v_month_start timestamptz := date_trunc('month', now());
  v_next_reset timestamptz := date_trunc('month', now()) + interval '1 month';
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT EXISTS(
    SELECT 1 FROM public.user_roles
    WHERE user_id = v_uid
      AND role IN ('admin'::app_role, 'beast'::app_role)
  ) INTO v_unlimited;

  SELECT monthly_limit, video_credits
    INTO v_limit, v_purchased
  FROM public.user_video_plans
  WHERE user_id = v_uid;

  v_limit := COALESCE(v_limit, 10);
  v_purchased := COALESCE(v_purchased, 0);

  SELECT COUNT(*) INTO v_gen
  FROM public.usage_logs
  WHERE user_id = v_uid
    AND feature_type = 'video_generation'
    AND created_at >= v_month_start;

  SELECT COUNT(*) INTO v_refund
  FROM public.usage_logs
  WHERE user_id = v_uid
    AND feature_type = 'video_generation_refund'
    AND created_at >= v_month_start;

  v_net := GREATEST(0, v_gen - v_refund);

  RETURN jsonb_build_object(
    'is_unlimited', v_unlimited,
    'monthly_limit', v_limit,
    'monthly_used', LEAST(v_net, v_limit),
    'monthly_remaining', GREATEST(0, v_limit - v_net),
    'purchased_credits', v_purchased,
    'next_reset_at', v_next_reset
  );
END;
$$;


--
-- Name: get_primary_key(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_primary_key(table_name text) RETURNS TABLE(column_name text)
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO 'public', 'pg_catalog'
    AS $$
  select kcu.column_name
  from information_schema.table_constraints tc
  join information_schema.key_column_usage kcu
    on tc.constraint_name = kcu.constraint_name
   and tc.table_schema = kcu.table_schema
  where tc.constraint_type = 'PRIMARY KEY'
    and tc.table_name = get_primary_key.table_name
    and tc.table_schema = 'public';
$$;


--
-- Name: get_prompt_master_leaderboard(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_prompt_master_leaderboard() RETURNS TABLE(user_id uuid, display_name text, total_ratings bigint, average_rating numeric, prompt_count bigint, score numeric)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: get_public_tables(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_public_tables() RETURNS TABLE(table_name text)
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: get_rank_name(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_rank_name(level integer) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: get_schema_ddl(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_schema_ddl(schema_name text) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: get_user_community_stats(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_user_community_stats(p_user_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: get_video_usage(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_video_usage(p_user_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: grant_invites_to_all_users(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.grant_invites_to_all_users(invite_count integer) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: grant_invites_to_user(uuid, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.grant_invites_to_user(target_user_id uuid, invite_count integer) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: grant_video_credits(uuid, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.grant_video_credits(p_user_id uuid, p_credits integer) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_new integer;
BEGIN
  IF p_credits IS NULL OR p_credits <= 0 THEN
    RAISE EXCEPTION 'p_credits must be a positive integer';
  END IF;

  INSERT INTO public.user_video_plans (user_id, video_credits)
  VALUES (p_user_id, p_credits)
  ON CONFLICT (user_id) DO UPDATE
    SET video_credits = COALESCE(public.user_video_plans.video_credits, 0) + EXCLUDED.video_credits,
        updated_at = now()
  RETURNING video_credits INTO v_new;

  RETURN v_new;
END;
$$;


--
-- Name: handle_new_user(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.handle_new_user() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: has_role(uuid, public.app_role); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;


--
-- Name: increment_challenge_progress(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.increment_challenge_progress(p_challenge_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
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


--
-- Name: increment_copy_count(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.increment_copy_count(prompt_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  UPDATE public.prompts
  SET copy_count = copy_count + 1
  WHERE id = prompt_id;
END;
$$;


--
-- Name: increment_prompts_transformed(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.increment_prompts_transformed(user_id_param uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  UPDATE public.profiles
  SET total_prompts_transformed = total_prompts_transformed + 1
  WHERE id = user_id_param;
END;
$$;


--
-- Name: infer_provider(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.infer_provider(p_model text) RETURNS text
    LANGUAGE sql IMMUTABLE
    SET search_path TO 'public'
    AS $$
  SELECT CASE
    WHEN p_model IS NULL OR p_model = '' THEN 'unknown'
    WHEN lower(p_model) LIKE 'claude%' THEN 'anthropic'
    WHEN lower(p_model) LIKE 'grok%' THEN 'xai'
    WHEN lower(p_model) LIKE 'whisper%'
      OR lower(p_model) LIKE 'gpt-%'
      OR lower(p_model) LIKE 'openai/%'
      OR lower(p_model) LIKE 'o3%'
      OR lower(p_model) LIKE 'o4%' THEN 'openai'
    WHEN lower(p_model) LIKE 'google/%' OR lower(p_model) LIKE 'gemini%' THEN 'lovable'
    WHEN lower(p_model) LIKE 'fal-%' THEN 'fal'
    WHEN lower(p_model) LIKE 'heygen%' THEN 'heygen'
    WHEN lower(p_model) LIKE 'kling%'
      OR lower(p_model) LIKE 'seedance%'
      OR lower(p_model) LIKE 'wan-%'
      OR lower(p_model) LIKE 'sora%'
      OR lower(p_model) LIKE 'pixverse%'
      OR lower(p_model) LIKE 'minimax%'
      OR lower(p_model) LIKE 'luma%' THEN 'kie'
    ELSE 'unknown'
  END
$$;


--
-- Name: is_workspace_admin(uuid, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.is_workspace_admin(_user_id uuid, _workspace_id uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1
    FROM workspace_members
    WHERE workspace_id = _workspace_id
    AND user_id = _user_id
    AND role IN ('owner', 'admin')
  )
$$;


--
-- Name: match_conversation_messages(public.vector, uuid, uuid[], integer, double precision); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.match_conversation_messages(query_embedding public.vector, conversation_id_param uuid, exclude_message_ids uuid[] DEFAULT ARRAY[]::uuid[], match_count integer DEFAULT 5, min_similarity double precision DEFAULT 0.75) RETURNS TABLE(id uuid, role text, content text, created_at timestamp with time zone, similarity double precision)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: notify_suggestion_completed(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.notify_suggestion_completed() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: notify_user_on_admin_comment(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.notify_user_on_admin_comment() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: prevent_duplicate_messages(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.prevent_duplicate_messages() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: process_invite_code_on_signup(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.process_invite_code_on_signup() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: prune_fsaos_assertion_jti(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.prune_fsaos_assertion_jti() RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  delete from public.fsaos_assertion_jti
  where seen_at < now() - interval '1 hour';
$$;


--
-- Name: recalculate_competitor_stats(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.recalculate_competitor_stats(competitor_id_param uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: record_credit_purchase_and_grant(text, uuid, integer, integer, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.record_credit_purchase_and_grant(p_session_id text, p_user_id uuid, p_credits integer, p_amount integer, p_currency text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_inserted integer;
BEGIN
  IF p_credits IS NULL OR p_credits <= 0 THEN
    RAISE EXCEPTION 'p_credits must be a positive integer';
  END IF;

  INSERT INTO public.credit_purchases (id, user_id, credits, amount_total, currency, status)
  VALUES (p_session_id, p_user_id, p_credits, p_amount, p_currency, 'completed')
  ON CONFLICT (id) DO NOTHING;

  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  IF v_inserted = 0 THEN
    -- Already processed by an earlier delivery.
    RETURN false;
  END IF;

  -- Same transaction as the insert above: a failure here rolls both back.
  PERFORM public.grant_video_credits(p_user_id, p_credits);
  RETURN true;
END;
$$;


--
-- Name: reset_monthly_token_allocation(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.reset_monthly_token_allocation(p_user_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  -- Reset gamma plan usage for the new billing period
  UPDATE public.user_gamma_plans
  SET current_month_usage = 0,
      updated_at = now()
  WHERE user_id = p_user_id;
END;
$$;


--
-- Name: search_kb_chunks(public.vector, uuid, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.search_kb_chunks(query_embedding public.vector, kb_id_param uuid, match_count integer DEFAULT 5) RETURNS TABLE(id uuid, content text, chunk_index integer, metadata jsonb, document_id uuid, similarity double precision)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: search_memory(public.vector, uuid, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.search_memory(query_embedding public.vector, user_id_param uuid, match_count integer DEFAULT 3) RETURNS TABLE(id uuid, summary text, conversation_context text, similarity double precision)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: sync_subscription_to_role(uuid, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.sync_subscription_to_role(p_user_id uuid, p_tier text, p_action text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: update_conversation_timestamp(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_conversation_timestamp() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  UPDATE public.conversations
  SET updated_at = now()
  WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$$;


--
-- Name: update_forum_category_thread_count(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_forum_category_thread_count() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: update_gamma_usage(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_gamma_usage() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  IF NEW.success = true THEN
    UPDATE user_gamma_plans
    SET current_month_usage = current_month_usage + 1,
        updated_at = now()
    WHERE user_id = NEW.user_id;
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: update_lead_magnet_updated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_lead_magnet_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;


--
-- Name: update_prompt_ratings(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_prompt_ratings() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  UPDATE prompts
  SET 
    rating_sum = COALESCE((SELECT SUM(rating) FROM prompt_ratings WHERE prompt_id = COALESCE(NEW.prompt_id, OLD.prompt_id)), 0),
    rating_count = COALESCE((SELECT COUNT(*) FROM prompt_ratings WHERE prompt_id = COALESCE(NEW.prompt_id, OLD.prompt_id)), 0)
  WHERE id = COALESCE(NEW.prompt_id, OLD.prompt_id);
  
  RETURN COALESCE(NEW, OLD);
END;
$$;


--
-- Name: update_updated_at_column(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_updated_at_column() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


--
-- Name: update_user_streak(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_user_streak(p_user_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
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
$$;


--
-- Name: use_invite_code(text, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.use_invite_code(invite_code text, _user_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: validate_invite_code(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.validate_invite_code(invite_code text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.invite_codes
    WHERE UPPER(TRIM(code)) = UPPER(TRIM(invite_code))
      AND is_active = true
      AND use_count < max_uses
  );
END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: activity_feed; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.activity_feed (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    event_type text NOT NULL,
    event_data jsonb DEFAULT '{}'::jsonb NOT NULL,
    is_public boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: ai_job_owners; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_job_owners (
    request_id text NOT NULL,
    user_id uuid NOT NULL,
    kind text DEFAULT 'image'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: auth_users_audit; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.auth_users_audit (
    id bigint NOT NULL,
    occurred_at timestamp with time zone DEFAULT now() NOT NULL,
    event text NOT NULL,
    user_id uuid,
    db_user text DEFAULT CURRENT_USER NOT NULL,
    session_user_name text DEFAULT SESSION_USER NOT NULL,
    application_name text,
    client_addr inet,
    txid bigint DEFAULT txid_current() NOT NULL,
    old_row jsonb,
    new_row jsonb
);


--
-- Name: auth_users_audit_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.auth_users_audit_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: auth_users_audit_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.auth_users_audit_id_seq OWNED BY public.auth_users_audit.id;


--
-- Name: badges; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.badges (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    description text NOT NULL,
    icon text NOT NULL,
    category text NOT NULL,
    xp_reward integer DEFAULT 0 NOT NULL,
    rarity text DEFAULT 'common'::text NOT NULL,
    requirement_type text NOT NULL,
    requirement_value integer DEFAULT 1 NOT NULL,
    is_secret boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: brand_voice_responses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.brand_voice_responses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    brand_voice_id uuid NOT NULL,
    question_id integer NOT NULL,
    question_text text NOT NULL,
    response_text text,
    audio_url text,
    response_method text,
    answered_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT brand_voice_responses_response_method_check CHECK ((response_method = ANY (ARRAY['audio'::text, 'text'::text])))
);


--
-- Name: brand_voices; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.brand_voices (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    name text NOT NULL,
    completion_percentage integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    version text DEFAULT 'full'::text NOT NULL,
    CONSTRAINT brand_voices_version_check CHECK ((version = ANY (ARRAY['full'::text, 'lite'::text])))
);


--
-- Name: campaign_emails; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.campaign_emails (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    campaign_id uuid NOT NULL,
    sequence_order integer DEFAULT 1 NOT NULL,
    subject_line text,
    preview_text text,
    body_html text,
    body_plain text,
    readability_score integer,
    engagement_score integer,
    conversion_score integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    variant_label text,
    is_primary_variant boolean DEFAULT true
);


--
-- Name: campaigns; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.campaigns (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    workspace_id uuid,
    kb_id uuid,
    name text NOT NULL,
    campaign_type text DEFAULT 'single'::text NOT NULL,
    target_product text,
    target_audience text,
    key_differentiation text,
    main_objection text,
    status text DEFAULT 'draft'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    settings jsonb DEFAULT '{}'::jsonb,
    voice_tone text,
    voice_examples jsonb DEFAULT '[]'::jsonb,
    specific_objections jsonb DEFAULT '[]'::jsonb,
    differentiation jsonb DEFAULT '{}'::jsonb,
    transformation_timeline jsonb DEFAULT '{}'::jsonb,
    funnel_context jsonb DEFAULT '{}'::jsonb,
    email_type text,
    business_name text,
    business_website text,
    business_description text,
    audience_description text,
    email_goal text,
    copywriting_framework text,
    main_message text,
    call_to_action text,
    personalization_level text DEFAULT 'medium'::text,
    formality_level text DEFAULT 'balanced'::text,
    emotional_intensity text DEFAULT 'medium'::text,
    psychological_triggers jsonb DEFAULT '[]'::jsonb,
    ab_testing_options jsonb,
    is_draft boolean DEFAULT false
);


--
-- Name: challenge_progress; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.challenge_progress (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    challenge_id uuid NOT NULL,
    current_value integer DEFAULT 0 NOT NULL,
    completed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: challenges; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.challenges (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    description text NOT NULL,
    challenge_type text NOT NULL,
    target_type text NOT NULL,
    target_value integer NOT NULL,
    xp_reward integer NOT NULL,
    badge_id uuid,
    starts_at timestamp with time zone NOT NULL,
    ends_at timestamp with time zone NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: chat_jobs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.chat_jobs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    conversation_id uuid NOT NULL,
    status text DEFAULT 'queued'::text NOT NULL,
    model text NOT NULL,
    messages jsonb NOT NULL,
    memories jsonb,
    partial_response text DEFAULT ''::text,
    full_response text,
    error_message text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    started_at timestamp with time zone,
    completed_at timestamp with time zone,
    metadata jsonb DEFAULT '{}'::jsonb
);


--
-- Name: chat_memory; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.chat_memory (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    summary text NOT NULL,
    original_message_id uuid NOT NULL,
    conversation_context text,
    embedding public.vector(1536),
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: coloring_book_projects; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.coloring_book_projects (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    title text NOT NULL,
    author_name text NOT NULL,
    theme text NOT NULL,
    num_pages integer DEFAULT 25 NOT NULL,
    book_cover_url text,
    pages jsonb,
    status text DEFAULT 'draft'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    size text DEFAULT '8.5x11'::text NOT NULL,
    lora_url text,
    lora_trigger_phrase text,
    generation_mode text DEFAULT 'automatic'::text,
    is_public boolean DEFAULT false,
    share_slug text,
    allow_download boolean DEFAULT true NOT NULL
);


--
-- Name: community_libraries; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.community_libraries (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    pack_id uuid NOT NULL,
    shared_by uuid NOT NULL,
    view_count integer DEFAULT 0,
    featured boolean DEFAULT false,
    shared_at timestamp with time zone DEFAULT now()
);


--
-- Name: community_posts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.community_posts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    post_type text DEFAULT 'tip'::text NOT NULL,
    content text NOT NULL,
    image_urls text[] DEFAULT '{}'::text[],
    reactions_count integer DEFAULT 0 NOT NULL,
    comments_count integer DEFAULT 0 NOT NULL,
    shares_count integer DEFAULT 0 NOT NULL,
    is_pinned boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: competitor_email_analysis; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.competitor_email_analysis (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email_id uuid NOT NULL,
    copy_framework text,
    emotional_triggers jsonb,
    hook_type text,
    cta_primary text,
    cta_count integer,
    proof_elements jsonb,
    voice_characteristics jsonb,
    offer_detected boolean DEFAULT false,
    offer_price numeric(10,2),
    offer_type text,
    urgency_level text,
    images_urls jsonb,
    links_extracted jsonb,
    key_insights jsonb,
    overall_score integer,
    analyzed_at timestamp with time zone DEFAULT now(),
    subject_line_score integer,
    copy_quality_score integer,
    cta_score integer,
    effectiveness_score integer,
    subject_line_feedback text,
    copy_quality_feedback text,
    cta_feedback text,
    recommendations jsonb DEFAULT '{}'::jsonb,
    CONSTRAINT competitor_email_analysis_copy_quality_score_check CHECK (((copy_quality_score >= 0) AND (copy_quality_score <= 100))),
    CONSTRAINT competitor_email_analysis_cta_score_check CHECK (((cta_score >= 0) AND (cta_score <= 100))),
    CONSTRAINT competitor_email_analysis_effectiveness_score_check CHECK (((effectiveness_score >= 0) AND (effectiveness_score <= 100))),
    CONSTRAINT competitor_email_analysis_subject_line_score_check CHECK (((subject_line_score >= 0) AND (subject_line_score <= 100)))
);


--
-- Name: competitor_emails; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.competitor_emails (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    competitor_id uuid NOT NULL,
    subject_line text NOT NULL,
    preview_text text,
    from_name text,
    from_email text,
    send_datetime timestamp with time zone NOT NULL,
    day_of_week text,
    time_of_day time without time zone,
    html_body text,
    plain_text_body text,
    raw_file_url text,
    word_count integer,
    reading_level numeric(3,1),
    is_analyzed boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now(),
    external_email_id text
);


--
-- Name: competitor_funnel_pages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.competitor_funnel_pages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    competitor_id uuid NOT NULL,
    page_url text NOT NULL,
    page_type text DEFAULT 'upsell'::text NOT NULL,
    sequence_order integer DEFAULT 1 NOT NULL,
    page_title text,
    headline text,
    subheadline text,
    offer_details jsonb DEFAULT '{}'::jsonb,
    price_points jsonb DEFAULT '[]'::jsonb,
    cta_buttons jsonb DEFAULT '[]'::jsonb,
    page_structure jsonb DEFAULT '{}'::jsonb,
    conversion_tactics jsonb DEFAULT '[]'::jsonb,
    images_found jsonb DEFAULT '[]'::jsonb,
    scraped_content text,
    html_content text,
    analyzed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: competitor_optin_page_analysis; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.competitor_optin_page_analysis (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    competitor_id uuid NOT NULL,
    page_url text NOT NULL,
    page_title text,
    headline text,
    subheadline text,
    value_proposition text,
    form_fields jsonb DEFAULT '[]'::jsonb,
    cta_buttons jsonb DEFAULT '[]'::jsonb,
    trust_elements jsonb DEFAULT '[]'::jsonb,
    social_proof jsonb DEFAULT '[]'::jsonb,
    page_structure jsonb DEFAULT '{}'::jsonb,
    images_found jsonb DEFAULT '[]'::jsonb,
    scraped_content text,
    analyzed_at timestamp with time zone DEFAULT now(),
    created_at timestamp with time zone DEFAULT now(),
    html_content text
);


--
-- Name: COLUMN competitor_optin_page_analysis.html_content; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.competitor_optin_page_analysis.html_content IS 'Full HTML content for swipe file reference';


--
-- Name: competitors; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.competitors (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    name text NOT NULL,
    industry text,
    website text,
    monitoring_email text NOT NULL,
    total_emails integer DEFAULT 0,
    first_email_date timestamp with time zone,
    last_email_date timestamp with time zone,
    notes text,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    voice_prompt text,
    voice_confidence_score integer DEFAULT 0,
    voice_last_updated timestamp with time zone,
    avg_emails_per_week numeric(5,2) DEFAULT 0,
    most_common_send_day text,
    most_common_send_time time without time zone
);


--
-- Name: content_calendar_projects; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.content_calendar_projects (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    project_name text NOT NULL,
    business_name text NOT NULL,
    industry text DEFAULT ''::text NOT NULL,
    target_audience text DEFAULT ''::text NOT NULL,
    main_offering text DEFAULT ''::text NOT NULL,
    unique_value text DEFAULT ''::text NOT NULL,
    brand_voice text DEFAULT ''::text NOT NULL,
    primary_goal text DEFAULT ''::text NOT NULL,
    knowledge_base text,
    platform text DEFAULT ''::text NOT NULL,
    late_profile_id text,
    auto_schedule_enabled boolean DEFAULT false NOT NULL,
    use_queue boolean DEFAULT false NOT NULL,
    brand_voice_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: content_calendars; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.content_calendars (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    project_id text NOT NULL,
    project_name text NOT NULL,
    business_name text NOT NULL,
    week_range text NOT NULL,
    calendar_data jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: conversations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.conversations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    title text DEFAULT 'New Chat'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    model text,
    kb_id text,
    rolling_summary text,
    summary_up_to_message_id uuid,
    summary_updated_at timestamp with time zone
);


--
-- Name: credit_purchases; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.credit_purchases (
    id text NOT NULL,
    user_id uuid NOT NULL,
    credits integer NOT NULL,
    amount_total integer,
    currency text,
    status text DEFAULT 'completed'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: custom_categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.custom_categories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    name text NOT NULL,
    color text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: direct_messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.direct_messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    conversation_id uuid NOT NULL,
    sender_id uuid NOT NULL,
    content text NOT NULL,
    read_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: dm_conversations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.dm_conversations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    participant_1 uuid NOT NULL,
    participant_2 uuid NOT NULL,
    last_message_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT dm_conversations_check CHECK ((participant_1 < participant_2))
);


--
-- Name: ebook_projects; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ebook_projects (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    workspace_id uuid,
    title text NOT NULL,
    author_name text NOT NULL,
    topic text NOT NULL,
    target_audience text NOT NULL,
    tone text DEFAULT 'conversational'::text NOT NULL,
    cta_enabled boolean DEFAULT false,
    cta_text text,
    cta_url text,
    table_of_contents jsonb DEFAULT '[]'::jsonb,
    chapters jsonb DEFAULT '[]'::jsonb,
    book_cover_url text,
    status text DEFAULT 'draft'::text NOT NULL,
    current_step text DEFAULT 'setup'::text,
    current_chapter integer DEFAULT 0,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    is_public boolean DEFAULT false,
    share_slug text,
    allow_download boolean DEFAULT true NOT NULL
);


--
-- Name: email_comparisons; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.email_comparisons (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    my_email_id uuid NOT NULL,
    compared_competitor_ids jsonb NOT NULL,
    competitor_benchmark jsonb NOT NULL,
    scores jsonb NOT NULL,
    gaps_identified jsonb NOT NULL,
    strengths_identified jsonb NOT NULL,
    specific_recommendations jsonb NOT NULL,
    competitor_example_ids jsonb,
    compared_at timestamp with time zone DEFAULT now()
);


--
-- Name: email_projects; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.email_projects (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    project_name text NOT NULL,
    email_type text NOT NULL,
    business_name text NOT NULL,
    product_service text NOT NULL,
    target_audience text NOT NULL,
    primary_goal text NOT NULL,
    secondary_goal text,
    framework text DEFAULT 'AIDA'::text NOT NULL,
    main_benefit text NOT NULL,
    pain_points text NOT NULL,
    unique_value text NOT NULL,
    proof_elements text,
    call_to_action text NOT NULL,
    urgency_element text,
    recipient_name text,
    company_name text,
    recent_activity text,
    personal_trigger text,
    tone text DEFAULT 'Professional'::text NOT NULL,
    formality_level integer DEFAULT 7,
    emotional_intensity integer DEFAULT 7,
    subject_line_style text DEFAULT 'Benefit'::text NOT NULL,
    subject_line_variants integer DEFAULT 5,
    email_length text DEFAULT 'Medium (150-300 words)'::text NOT NULL,
    include_ps boolean DEFAULT true,
    include_testimonial boolean DEFAULT false,
    triggers text[] DEFAULT ARRAY[]::text[],
    generate_variants boolean DEFAULT true,
    variant_count integer DEFAULT 3,
    brand_voice_id uuid,
    generated_emails jsonb,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    kb_id uuid,
    CONSTRAINT email_projects_emotional_intensity_check CHECK (((emotional_intensity >= 1) AND (emotional_intensity <= 10))),
    CONSTRAINT email_projects_formality_level_check CHECK (((formality_level >= 1) AND (formality_level <= 10)))
);


--
-- Name: email_sequences; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.email_sequences (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    workspace_id uuid,
    name text NOT NULL,
    description text,
    sequence_type text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    goal text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: form_submissions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.form_submissions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    landing_page_id uuid NOT NULL,
    lead_magnet_id uuid,
    email text NOT NULL,
    first_name text,
    last_name text,
    phone text,
    company text,
    additional_data jsonb,
    opted_in_marketing boolean DEFAULT true,
    utm_source text,
    utm_medium text,
    utm_campaign text,
    referrer text,
    user_agent text,
    ip_address text,
    lead_magnet_sent boolean DEFAULT false,
    lead_magnet_sent_at timestamp with time zone,
    added_to_sequence boolean DEFAULT false,
    sequence_id uuid,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: form_submissions_safe; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.form_submissions_safe WITH (security_invoker='on') AS
 SELECT id,
    landing_page_id,
    lead_magnet_id,
    sequence_id,
        CASE
            WHEN (email IS NOT NULL) THEN (("left"(email, 2) || '***@'::text) || split_part(email, '@'::text, 2))
            ELSE NULL::text
        END AS email_masked,
    first_name,
    last_name,
    company,
        CASE
            WHEN (phone IS NOT NULL) THEN '***-****'::text
            ELSE NULL::text
        END AS phone_masked,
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


--
-- Name: forum_categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.forum_categories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    slug text NOT NULL,
    description text,
    icon text DEFAULT '💬'::text NOT NULL,
    display_order integer DEFAULT 0 NOT NULL,
    thread_count integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: forum_replies; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.forum_replies (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    thread_id uuid NOT NULL,
    user_id uuid NOT NULL,
    content text NOT NULL,
    parent_reply_id uuid,
    upvote_count integer DEFAULT 0 NOT NULL,
    downvote_count integer DEFAULT 0 NOT NULL,
    is_accepted_answer boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: forum_threads; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.forum_threads (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    category_id uuid NOT NULL,
    user_id uuid NOT NULL,
    title text NOT NULL,
    content text NOT NULL,
    is_pinned boolean DEFAULT false NOT NULL,
    is_locked boolean DEFAULT false NOT NULL,
    is_solved boolean DEFAULT false NOT NULL,
    view_count integer DEFAULT 0 NOT NULL,
    reply_count integer DEFAULT 0 NOT NULL,
    upvote_count integer DEFAULT 0 NOT NULL,
    last_reply_at timestamp with time zone,
    last_reply_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: forum_votes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.forum_votes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    thread_id uuid,
    reply_id uuid,
    vote_type text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT forum_votes_check CHECK ((((thread_id IS NOT NULL) AND (reply_id IS NULL)) OR ((thread_id IS NULL) AND (reply_id IS NOT NULL)))),
    CONSTRAINT forum_votes_vote_type_check CHECK ((vote_type = ANY (ARRAY['up'::text, 'down'::text])))
);


--
-- Name: frameworks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.frameworks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    framework_name text NOT NULL,
    description text,
    category text,
    times_used integer DEFAULT 0,
    example_email_ids jsonb DEFAULT '[]'::jsonb,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: fsaos_assertion_jti; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.fsaos_assertion_jti (
    jti uuid NOT NULL,
    op_id uuid,
    seen_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: fsaos_backfill_run; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.fsaos_backfill_run (
    id bigint NOT NULL,
    user_id uuid NOT NULL,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    finished_at timestamp with time zone,
    duration_ms bigint,
    layer_counts jsonb DEFAULT '{}'::jsonb NOT NULL,
    total_rows bigint DEFAULT 0 NOT NULL,
    status text DEFAULT 'running'::text NOT NULL,
    notes text,
    attribution_summary jsonb DEFAULT '{}'::jsonb NOT NULL
);


--
-- Name: fsaos_backfill_run_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.fsaos_backfill_run_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: fsaos_backfill_run_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.fsaos_backfill_run_id_seq OWNED BY public.fsaos_backfill_run.id;


--
-- Name: fsaos_dedupe_backup_20260805; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.fsaos_dedupe_backup_20260805 (
    backup_id uuid DEFAULT gen_random_uuid() NOT NULL,
    source_table text NOT NULL,
    row_id uuid NOT NULL,
    user_id uuid NOT NULL,
    url text,
    row_data jsonb NOT NULL,
    backed_up_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: fsaos_ingest_config; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.fsaos_ingest_config (
    key text NOT NULL,
    value text NOT NULL
);


--
-- Name: fsaos_ingest_dlq; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.fsaos_ingest_dlq (
    id bigint NOT NULL,
    failed_at timestamp with time zone DEFAULT now() NOT NULL,
    attempts integer NOT NULL,
    last_status integer,
    payload jsonb NOT NULL
);


--
-- Name: fsaos_ingest_dlq_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.fsaos_ingest_dlq_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: fsaos_ingest_dlq_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.fsaos_ingest_dlq_id_seq OWNED BY public.fsaos_ingest_dlq.id;


--
-- Name: fsaos_url_map; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.fsaos_url_map (
    table_name text NOT NULL,
    url_template text NOT NULL,
    id_column text DEFAULT 'id'::text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: funnel_blueprint_projects; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.funnel_blueprint_projects (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    name text NOT NULL,
    business_name text,
    industry text,
    target_market text,
    selected_competitor_ids uuid[] DEFAULT '{}'::uuid[],
    status text DEFAULT 'draft'::text,
    blueprint_data jsonb,
    executive_summary text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: funnel_blueprint_sections; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.funnel_blueprint_sections (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    project_id uuid NOT NULL,
    section_type text NOT NULL,
    section_order integer NOT NULL,
    title text NOT NULL,
    content jsonb NOT NULL,
    insights text[],
    recommendations text[],
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: gamma_generations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.gamma_generations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    format character varying NOT NULL,
    text_mode character varying NOT NULL,
    num_cards integer NOT NULL,
    input_text_length integer NOT NULL,
    image_source character varying,
    export_format character varying,
    gamma_response_id character varying,
    response_data jsonb,
    success boolean DEFAULT false NOT NULL,
    error_message text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    final_status text,
    completed_at timestamp with time zone,
    download_url text,
    storage_path text
);


--
-- Name: ghl_sync_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ghl_sync_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    calendar_id uuid,
    days_synced integer NOT NULL,
    status text NOT NULL,
    error_message text,
    synced_at timestamp with time zone DEFAULT now()
);


--
-- Name: hire_postings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.hire_postings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    initial_description text NOT NULL,
    hours_per_week text NOT NULL,
    experience_level text NOT NULL,
    budget_range text NOT NULL,
    hiring_goal text NOT NULL,
    generated_content jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: image_packs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.image_packs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    title text NOT NULL,
    description text,
    cover_image_url text,
    price numeric(10,2),
    etsy_listing_url text,
    is_published boolean DEFAULT false,
    download_count integer DEFAULT 0,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: image_tags; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.image_tags (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    image_id uuid NOT NULL,
    tag text NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: improvement_tracking; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.improvement_tracking (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    metric_name text NOT NULL,
    score integer NOT NULL,
    measurement_date date DEFAULT CURRENT_DATE,
    notes text,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: invite_code_usage; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.invite_code_usage (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    invite_code_id uuid NOT NULL,
    user_id uuid NOT NULL,
    used_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: invite_codes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.invite_codes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code text NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    used_by uuid,
    used_at timestamp with time zone,
    is_active boolean DEFAULT true NOT NULL,
    max_uses integer DEFAULT 1 NOT NULL,
    use_count integer DEFAULT 0 NOT NULL,
    notes text,
    membership_tier text DEFAULT 'basic'::text NOT NULL,
    CONSTRAINT invite_codes_code_format CHECK ((code ~ '^[A-Z0-9-]{6,20}$'::text)),
    CONSTRAINT invite_codes_membership_tier_check CHECK ((membership_tier = ANY (ARRAY['elite'::text, 'basic'::text])))
);


--
-- Name: invite_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.invite_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    message text,
    status text DEFAULT 'pending'::text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    resolved_at timestamp with time zone,
    resolved_by uuid,
    CONSTRAINT invite_requests_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text])))
);


--
-- Name: knowledge_base_chunks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.knowledge_base_chunks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    document_id uuid NOT NULL,
    kb_id uuid NOT NULL,
    content text NOT NULL,
    embedding public.vector(1536),
    chunk_index integer NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: knowledge_base_documents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.knowledge_base_documents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    kb_id uuid NOT NULL,
    title text,
    content text,
    file_url text,
    file_type text,
    metadata jsonb DEFAULT '{}'::jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    file_name text,
    file_path text,
    file_size bigint,
    mime_type text,
    status text DEFAULT 'pending'::text,
    chunk_count integer DEFAULT 0,
    error_message text
);


--
-- Name: knowledge_bases; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.knowledge_bases (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    workspace_id uuid,
    name text NOT NULL,
    description text,
    color text DEFAULT '#3B82F6'::text,
    is_shared boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    brand_voice_id uuid
);


--
-- Name: landing_page_analysis; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.landing_page_analysis (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email_id uuid NOT NULL,
    cta_url text NOT NULL,
    page_title text,
    headline text,
    subheadline text,
    offer_details jsonb DEFAULT '{}'::jsonb,
    page_structure jsonb DEFAULT '{}'::jsonb,
    cta_buttons jsonb DEFAULT '[]'::jsonb,
    messaging_consistency_score integer,
    scraped_content text,
    images_found jsonb DEFAULT '[]'::jsonb,
    analyzed_at timestamp with time zone DEFAULT now(),
    created_at timestamp with time zone DEFAULT now(),
    html_content text
);


--
-- Name: COLUMN landing_page_analysis.html_content; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.landing_page_analysis.html_content IS 'Full HTML content for swipe file reference';


--
-- Name: landing_page_domains; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.landing_page_domains (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    landing_page_id uuid,
    user_id uuid,
    domain text NOT NULL,
    verification_token text NOT NULL,
    is_verified boolean DEFAULT false,
    verified_at timestamp with time zone,
    dns_records jsonb,
    ssl_provisioned boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: landing_page_projects; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.landing_page_projects (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    business_name text NOT NULL,
    industry text NOT NULL,
    landing_page_goal text NOT NULL,
    target_audience text NOT NULL,
    main_offer text NOT NULL,
    website_url text,
    logo_url text,
    template_id text NOT NULL,
    brand_colors jsonb DEFAULT '{"primary": "#000000", "secondary": "#000000"}'::jsonb NOT NULL,
    font_style text DEFAULT 'Modern Sans'::text NOT NULL,
    layout_density text DEFAULT 'Balanced'::text NOT NULL,
    cta_button_style text DEFAULT 'Rounded'::text NOT NULL,
    generated_copy jsonb,
    form_fields jsonb DEFAULT '[]'::jsonb,
    form_submit_text text DEFAULT 'Submit'::text,
    thank_you_message text DEFAULT 'Thank you for your submission!'::text,
    html_export text,
    preview_url text,
    status text DEFAULT 'draft'::text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    slug text,
    is_published boolean DEFAULT false,
    published_at timestamp with time zone,
    published_html text,
    storage_path text,
    public_url text,
    custom_domain text,
    domain_verified boolean DEFAULT false,
    domain_verification_token text,
    ssl_status text DEFAULT 'pending'::text,
    page_views integer DEFAULT 0,
    last_viewed_at timestamp with time zone,
    lead_magnet_id uuid,
    form_config jsonb DEFAULT '{"fields": ["email", "first_name"], "submitText": "Download Now", "redirectUrl": null}'::jsonb,
    email_sequence_id uuid,
    CONSTRAINT landing_page_projects_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'completed'::text])))
);


--
-- Name: lead_magnet_projects; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lead_magnet_projects (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    workspace_id uuid,
    industry_template_id text,
    language_code text DEFAULT 'en-US'::text,
    business_name text,
    industry text,
    ideal_customer text,
    main_problem text,
    customer_journey text,
    preferred_type text,
    title text NOT NULL,
    structured_content jsonb NOT NULL,
    cover_image_url text,
    pdf_url text,
    status text DEFAULT 'draft'::text,
    landing_page_id uuid,
    email_sequence_id uuid,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT lead_magnet_projects_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'completed'::text, 'published'::text])))
);


--
-- Name: messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    conversation_id uuid NOT NULL,
    role text NOT NULL,
    content text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    attachments jsonb DEFAULT '[]'::jsonb,
    images jsonb DEFAULT '[]'::jsonb,
    attachment_text text,
    embedding public.vector(1536),
    embedding_model text,
    CONSTRAINT messages_role_check CHECK ((role = ANY (ARRAY['user'::text, 'assistant'::text])))
);


--
-- Name: morph_styles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.morph_styles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    thumbnail_url text NOT NULL,
    prompt text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    display_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    created_by uuid NOT NULL,
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: music_tracks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.music_tracks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    title text NOT NULL,
    prompt text,
    tags text,
    audio_url text NOT NULL,
    image_url text,
    duration numeric DEFAULT 0,
    task_id text,
    original_track_id text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: my_email_analysis; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.my_email_analysis (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    my_email_id uuid NOT NULL,
    copy_framework text,
    emotional_triggers jsonb,
    hook_type text,
    cta_primary text,
    cta_count integer,
    proof_elements jsonb,
    voice_characteristics jsonb,
    offer_detected boolean DEFAULT false,
    offer_details jsonb,
    images_urls jsonb,
    links_extracted jsonb,
    key_insights jsonb,
    overall_score integer,
    analyzed_at timestamp with time zone DEFAULT now()
);


--
-- Name: my_emails; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.my_emails (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    subject_line text NOT NULL,
    preview_text text,
    send_datetime timestamp with time zone NOT NULL,
    html_body text,
    plain_text_body text,
    raw_file_url text,
    email_platform text,
    external_email_id text,
    word_count integer,
    reading_level numeric(3,1),
    is_analyzed boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: newsletter_projects; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.newsletter_projects (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    project_name text NOT NULL,
    newsletter_name text NOT NULL,
    industry text NOT NULL,
    target_audience text NOT NULL,
    tone text DEFAULT 'Professional'::text NOT NULL,
    default_articles integer DEFAULT 5 NOT NULL,
    default_date_range text DEFAULT 'Last Week'::text NOT NULL,
    brand_context text,
    kb_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: notifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    type text NOT NULL,
    title text NOT NULL,
    message text NOT NULL,
    related_id uuid,
    is_read boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: offer_emails; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.offer_emails (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    offer_id uuid NOT NULL,
    email_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: offers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.offers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    competitor_id uuid NOT NULL,
    offer_name text,
    price numeric(10,2),
    offer_type text,
    payment_options jsonb DEFAULT '[]'::jsonb,
    bonuses jsonb DEFAULT '[]'::jsonb,
    guarantee text,
    urgency_type text,
    urgency_deadline timestamp with time zone,
    first_seen_date timestamp with time zone NOT NULL,
    last_seen_date timestamp with time zone NOT NULL,
    times_promoted integer DEFAULT 1,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: old_users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.old_users (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email text NOT NULL,
    is_migrated boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: pack_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pack_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    pack_id uuid NOT NULL,
    image_id uuid NOT NULL,
    sort_order integer DEFAULT 0,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: password_reset_tokens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.password_reset_tokens (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email text NOT NULL,
    token text NOT NULL,
    expires_at timestamp with time zone,
    used_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: pending_music_jobs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pending_music_jobs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    task_id text,
    prompt text,
    style text,
    title text,
    custom_mode boolean DEFAULT false,
    instrumental boolean DEFAULT false,
    status text DEFAULT 'pending'::text NOT NULL,
    provider_status text,
    audio_url text,
    error_message text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone DEFAULT (now() + '24:00:00'::interval) NOT NULL
);


--
-- Name: pending_video_jobs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pending_video_jobs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    task_id text,
    request_id text,
    model text NOT NULL,
    mode text NOT NULL,
    prompt text,
    status text DEFAULT 'pending'::text NOT NULL,
    video_url text,
    error_message text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    response_url text,
    status_url text
);


--
-- Name: persona_projects; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.persona_projects (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    industry text,
    product_service text,
    price_point text,
    target_market text,
    current_insights text,
    geo_focus text,
    generated_content text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: post_comments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.post_comments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    post_id uuid NOT NULL,
    user_id uuid NOT NULL,
    content text NOT NULL,
    parent_comment_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: post_reactions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.post_reactions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    post_id uuid NOT NULL,
    user_id uuid NOT NULL,
    reaction_type text DEFAULT 'like'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.profiles (
    id uuid NOT NULL,
    email text NOT NULL,
    display_name text,
    avatar_url text,
    total_prompts_transformed integer DEFAULT 0,
    created_at timestamp with time zone DEFAULT now(),
    available_invites integer DEFAULT 5 NOT NULL,
    affiliate_link text,
    referrer_affiliate_link text,
    signup_source text DEFAULT 'standard'::text
);


--
-- Name: COLUMN profiles.signup_source; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.profiles.signup_source IS 'Tracks where the user signed up from (standard, infinity, etc.)';


--
-- Name: user_roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_roles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    role public.app_role NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: profiles_with_roles; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.profiles_with_roles WITH (security_invoker='true') AS
 SELECT id,
    created_at,
    total_prompts_transformed,
    available_invites,
    email,
    display_name,
    avatar_url,
    affiliate_link,
    referrer_affiliate_link,
    (EXISTS ( SELECT 1
           FROM public.user_roles
          WHERE ((user_roles.user_id = p.id) AND (user_roles.role = 'admin'::public.app_role)))) AS is_admin,
    (EXISTS ( SELECT 1
           FROM public.user_roles
          WHERE ((user_roles.user_id = p.id) AND (user_roles.role = 'elite_member'::public.app_role)))) AS is_elite,
    (EXISTS ( SELECT 1
           FROM public.user_roles
          WHERE ((user_roles.user_id = p.id) AND (user_roles.role = 'beast'::public.app_role)))) AS is_beast
   FROM public.profiles p;


--
-- Name: VIEW profiles_with_roles; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON VIEW public.profiles_with_roles IS 'View with security_invoker=true - enforces RLS from underlying profiles and user_roles tables. Users can only see their own profile unless they are admins.';


--
-- Name: prompt_comments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.prompt_comments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    prompt_id uuid NOT NULL,
    user_id uuid NOT NULL,
    content text NOT NULL,
    parent_comment_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: prompt_ratings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.prompt_ratings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    prompt_id uuid NOT NULL,
    user_id uuid NOT NULL,
    rating integer NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT prompt_ratings_rating_check CHECK (((rating >= 1) AND (rating <= 5)))
);


--
-- Name: prompts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.prompts (
    id uuid DEFAULT extensions.uuid_generate_v4() NOT NULL,
    user_id uuid NOT NULL,
    original_prompt text NOT NULL,
    enhanced_prompt text NOT NULL,
    complexity_level text,
    techniques_used jsonb,
    usage_notes text,
    created_at timestamp with time zone DEFAULT now(),
    image_url text,
    title text,
    category text,
    is_public boolean DEFAULT false NOT NULL,
    share_slug text,
    rating_sum integer DEFAULT 0,
    rating_count integer DEFAULT 0,
    average_rating numeric(3,2) GENERATED ALWAYS AS (
CASE
    WHEN (rating_count > 0) THEN round(((rating_sum)::numeric / (rating_count)::numeric), 2)
    ELSE (0)::numeric
END) STORED,
    copy_count integer DEFAULT 0 NOT NULL,
    workspace_id uuid,
    CONSTRAINT prompts_complexity_level_check CHECK ((complexity_level = ANY (ARRAY['low'::text, 'medium'::text, 'high'::text])))
);


--
-- Name: recommendations_given; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.recommendations_given (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    my_email_id uuid NOT NULL,
    recommendation_text text NOT NULL,
    how_to_fix text NOT NULL,
    priority text NOT NULL,
    category text NOT NULL,
    competitor_example_email_id uuid,
    expected_impact text,
    status text DEFAULT 'pending'::text,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: remembered_messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.remembered_messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    message_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: scraper_projects; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.scraper_projects (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    project_name text NOT NULL,
    default_format text DEFAULT 'Markdown'::text NOT NULL,
    extract_main_content boolean DEFAULT true NOT NULL,
    include_screenshots boolean DEFAULT false NOT NULL,
    text_only boolean DEFAULT false NOT NULL,
    saved_urls jsonb DEFAULT '[]'::jsonb NOT NULL,
    ai_analysis_enabled boolean DEFAULT false NOT NULL,
    analysis_instructions text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: sequence_emails; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sequence_emails (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    sequence_id uuid NOT NULL,
    email_project_id uuid,
    step_order integer NOT NULL,
    delay_days integer DEFAULT 0 NOT NULL,
    delay_hours integer DEFAULT 0 NOT NULL,
    subject_line text,
    email_content text,
    trigger_condition text,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: subscription_plans; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.subscription_plans (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tier text NOT NULL,
    name text NOT NULL,
    description text,
    monthly_price_cents integer NOT NULL,
    yearly_price_cents integer,
    stripe_monthly_price_id text,
    stripe_yearly_price_id text,
    features jsonb DEFAULT '[]'::jsonb NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: suggestion_comments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.suggestion_comments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    suggestion_id uuid NOT NULL,
    user_id uuid NOT NULL,
    message text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: suggestions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.suggestions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    title text NOT NULL,
    description text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    reviewed_at timestamp with time zone,
    reviewed_by uuid,
    is_priority boolean DEFAULT false,
    completed_at timestamp with time zone,
    admin_notes text
);


--
-- Name: tool_conversations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tool_conversations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    tool_id uuid NOT NULL,
    title text DEFAULT 'New Session'::text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: tool_messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tool_messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    conversation_id uuid NOT NULL,
    role text NOT NULL,
    content text NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT tool_messages_role_check CHECK ((role = ANY (ARRAY['user'::text, 'assistant'::text])))
);


--
-- Name: tools; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tools (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    image_url text,
    system_prompt text NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    description text
);


--
-- Name: top_prompts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.top_prompts (
    id uuid DEFAULT extensions.uuid_generate_v4() NOT NULL,
    original_prompt text NOT NULL,
    enhanced_prompt text NOT NULL,
    category text NOT NULL,
    use_case_description text,
    complexity_level text,
    techniques_used jsonb,
    is_featured boolean DEFAULT false,
    created_by_admin_id uuid,
    created_at timestamp with time zone DEFAULT now(),
    view_count integer DEFAULT 0,
    image_url text,
    title text,
    CONSTRAINT top_prompts_complexity_level_check CHECK ((complexity_level = ANY (ARRAY['low'::text, 'medium'::text, 'high'::text])))
);


--
-- Name: trained_loras; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.trained_loras (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    name text NOT NULL,
    trigger_phrase text,
    lora_url text NOT NULL,
    config_url text,
    status text DEFAULT 'training'::text NOT NULL,
    error_message text,
    training_steps integer DEFAULT 2500,
    learning_rate double precision DEFAULT 0.00009,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    completed_at timestamp with time zone,
    workspace_id uuid,
    thumbnail_url text
);


--
-- Name: transcriptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.transcriptions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    title text NOT NULL,
    transcript text NOT NULL,
    translated_text text,
    target_language text,
    format_mode text DEFAULT 'smart'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: usage_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.usage_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    feature_type text NOT NULL,
    metadata jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    model_used text,
    input_tokens integer DEFAULT 0,
    output_tokens integer DEFAULT 0,
    total_tokens integer DEFAULT 0,
    estimated_cost_usd numeric(10,6) DEFAULT 0
);


--
-- Name: user_badges; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_badges (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    badge_id uuid NOT NULL,
    earned_at timestamp with time zone DEFAULT now() NOT NULL,
    notified boolean DEFAULT false NOT NULL
);


--
-- Name: user_comparison_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_comparison_settings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    comparison_enabled boolean DEFAULT false,
    selected_competitor_ids jsonb,
    my_email_ingest_method text,
    my_email_address text,
    api_connection_data jsonb,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: user_connected_accounts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_connected_accounts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    profile_id text NOT NULL,
    platform text NOT NULL,
    account_id text NOT NULL,
    username text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: user_follows; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_follows (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    follower_id uuid NOT NULL,
    following_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT user_follows_check CHECK ((follower_id <> following_id))
);


--
-- Name: user_gamma_plans; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_gamma_plans (
    user_id uuid NOT NULL,
    plan_type character varying DEFAULT 'free'::character varying NOT NULL,
    monthly_limit integer DEFAULT 10 NOT NULL,
    current_month_usage integer DEFAULT 0 NOT NULL,
    last_reset_date date DEFAULT CURRENT_DATE NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: user_goals; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_goals (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    metric_name text NOT NULL,
    current_score integer NOT NULL,
    target_score integer NOT NULL,
    target_date date,
    status text DEFAULT 'active'::text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: user_images; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_images (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    title text NOT NULL,
    description text,
    image_url text NOT NULL,
    prompt_used text,
    model_used text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    is_public boolean DEFAULT false,
    download_count integer DEFAULT 0,
    workspace_id uuid,
    share_slug text,
    fsaos_ref text
);


--
-- Name: user_images_base64_backup; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_images_base64_backup (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    image_url text NOT NULL,
    backed_up_at timestamp with time zone DEFAULT now() NOT NULL,
    migrated_at timestamp with time zone,
    new_url text
);


--
-- Name: user_integrations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_integrations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    integration_type text NOT NULL,
    ghl_webhook_url text,
    ghl_location_id text,
    is_active boolean DEFAULT true,
    auto_sync_enabled boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: user_late_profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_late_profiles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    late_profile_id text NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: user_scheduled_posts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_scheduled_posts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    late_post_id text NOT NULL,
    content_preview text,
    scheduled_for timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: user_streaks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_streaks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    current_streak integer DEFAULT 0 NOT NULL,
    longest_streak integer DEFAULT 0 NOT NULL,
    last_active_date date,
    streak_freezes_remaining integer DEFAULT 1 NOT NULL,
    streak_freezes_used_this_month integer DEFAULT 0 NOT NULL,
    last_freeze_reset date,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: user_subscriptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_subscriptions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    subscription_tier text NOT NULL,
    subscription_source text NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    stripe_customer_id text,
    stripe_subscription_id text,
    stripe_price_id text,
    current_period_start timestamp with time zone,
    current_period_end timestamp with time zone,
    cancel_at_period_end boolean DEFAULT false,
    canceled_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: user_video_plans; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_video_plans (
    user_id uuid NOT NULL,
    plan_type text DEFAULT 'free'::text NOT NULL,
    monthly_limit integer DEFAULT 10 NOT NULL,
    current_month_usage integer DEFAULT 0 NOT NULL,
    last_reset_date date DEFAULT (date_trunc('month'::text, (CURRENT_DATE)::timestamp with time zone))::date NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    video_credits integer DEFAULT 0 NOT NULL
);


--
-- Name: user_videos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_videos (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    title text NOT NULL,
    description text,
    video_url text NOT NULL,
    thumbnail_url text,
    prompt_used text,
    model_used text,
    duration_seconds integer,
    is_public boolean DEFAULT false,
    download_count integer DEFAULT 0,
    workspace_id uuid,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    share_slug text,
    fsaos_ref text
);


--
-- Name: user_xp; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_xp (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    current_xp integer DEFAULT 0 NOT NULL,
    current_level integer DEFAULT 1 NOT NULL,
    total_xp_earned integer DEFAULT 0 NOT NULL,
    rank_name text DEFAULT 'Novice'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: vsl_projects; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.vsl_projects (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    project_name text NOT NULL,
    product_name text NOT NULL,
    target_audience text,
    problem_solution text,
    unique_mechanism text,
    proof_elements text,
    price_point text,
    guarantee text,
    urgency_scarcity text,
    tone text DEFAULT 'conversational'::text,
    generated_script text,
    share_slug text,
    is_public boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    monthly_price numeric,
    annual_price numeric,
    mode text DEFAULT 'simple'::text,
    what_it_does text,
    main_benefit text,
    what_they_tried text,
    dream_outcome text,
    vsl_length text DEFAULT '12-15 min'::text,
    energy_level integer DEFAULT 7,
    reviews text,
    market_sophistication integer,
    secondary_pains text,
    objections text,
    language_patterns text,
    bonuses text,
    payment_options text,
    scarcity_element text,
    risk_reversal text,
    testimonial_count integer,
    case_studies text,
    authority text,
    scientific_backing text,
    opening_style text,
    proof_type_priority text,
    close_style text,
    include_sections jsonb
);


--
-- Name: waitlist; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.waitlist (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: workspace_invites; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.workspace_invites (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    workspace_id uuid NOT NULL,
    email text NOT NULL,
    invited_by uuid NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone DEFAULT (now() + '7 days'::interval) NOT NULL
);


--
-- Name: workspace_members; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.workspace_members (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    workspace_id uuid NOT NULL,
    user_id uuid NOT NULL,
    role text DEFAULT 'member'::text NOT NULL,
    joined_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: workspaces; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.workspaces (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    owner_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: xp_transactions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.xp_transactions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    amount integer NOT NULL,
    source_type text NOT NULL,
    source_id uuid,
    multiplier numeric(3,2) DEFAULT 1.0 NOT NULL,
    description text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: youtube_script_projects; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.youtube_script_projects (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    project_name text NOT NULL,
    news_article_title text,
    news_article_url text,
    news_article_summary text,
    news_source text,
    news_published_at timestamp with time zone,
    script_type text NOT NULL,
    niche text NOT NULL,
    angle text,
    target_duration text,
    brand_voice_id uuid,
    generated_script text,
    generated_hooks text[],
    thumbnail_ideas text[],
    seo_tags text[],
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT youtube_script_projects_script_type_check CHECK ((script_type = ANY (ARRAY['shorts'::text, 'long_form'::text, 'live'::text])))
);


--
-- Name: auth_users_audit id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auth_users_audit ALTER COLUMN id SET DEFAULT nextval('public.auth_users_audit_id_seq'::regclass);


--
-- Name: fsaos_backfill_run id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fsaos_backfill_run ALTER COLUMN id SET DEFAULT nextval('public.fsaos_backfill_run_id_seq'::regclass);


--
-- Name: fsaos_ingest_dlq id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fsaos_ingest_dlq ALTER COLUMN id SET DEFAULT nextval('public.fsaos_ingest_dlq_id_seq'::regclass);


--
-- Name: activity_feed activity_feed_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activity_feed
    ADD CONSTRAINT activity_feed_pkey PRIMARY KEY (id);


--
-- Name: ai_job_owners ai_job_owners_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_job_owners
    ADD CONSTRAINT ai_job_owners_pkey PRIMARY KEY (request_id);


--
-- Name: auth_users_audit auth_users_audit_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auth_users_audit
    ADD CONSTRAINT auth_users_audit_pkey PRIMARY KEY (id);


--
-- Name: badges badges_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.badges
    ADD CONSTRAINT badges_name_key UNIQUE (name);


--
-- Name: badges badges_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.badges
    ADD CONSTRAINT badges_pkey PRIMARY KEY (id);


--
-- Name: brand_voice_responses brand_voice_responses_brand_voice_id_question_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.brand_voice_responses
    ADD CONSTRAINT brand_voice_responses_brand_voice_id_question_id_key UNIQUE (brand_voice_id, question_id);


--
-- Name: brand_voice_responses brand_voice_responses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.brand_voice_responses
    ADD CONSTRAINT brand_voice_responses_pkey PRIMARY KEY (id);


--
-- Name: brand_voices brand_voices_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.brand_voices
    ADD CONSTRAINT brand_voices_pkey PRIMARY KEY (id);


--
-- Name: campaign_emails campaign_emails_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaign_emails
    ADD CONSTRAINT campaign_emails_pkey PRIMARY KEY (id);


--
-- Name: campaigns campaigns_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaigns
    ADD CONSTRAINT campaigns_pkey PRIMARY KEY (id);


--
-- Name: challenge_progress challenge_progress_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.challenge_progress
    ADD CONSTRAINT challenge_progress_pkey PRIMARY KEY (id);


--
-- Name: challenge_progress challenge_progress_user_id_challenge_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.challenge_progress
    ADD CONSTRAINT challenge_progress_user_id_challenge_id_key UNIQUE (user_id, challenge_id);


--
-- Name: challenges challenges_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.challenges
    ADD CONSTRAINT challenges_pkey PRIMARY KEY (id);


--
-- Name: chat_jobs chat_jobs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.chat_jobs
    ADD CONSTRAINT chat_jobs_pkey PRIMARY KEY (id);


--
-- Name: chat_memory chat_memory_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.chat_memory
    ADD CONSTRAINT chat_memory_pkey PRIMARY KEY (id);


--
-- Name: coloring_book_projects coloring_book_projects_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coloring_book_projects
    ADD CONSTRAINT coloring_book_projects_pkey PRIMARY KEY (id);


--
-- Name: coloring_book_projects coloring_book_projects_share_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coloring_book_projects
    ADD CONSTRAINT coloring_book_projects_share_slug_key UNIQUE (share_slug);


--
-- Name: community_libraries community_libraries_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.community_libraries
    ADD CONSTRAINT community_libraries_pkey PRIMARY KEY (id);


--
-- Name: community_posts community_posts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.community_posts
    ADD CONSTRAINT community_posts_pkey PRIMARY KEY (id);


--
-- Name: competitor_email_analysis competitor_email_analysis_email_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.competitor_email_analysis
    ADD CONSTRAINT competitor_email_analysis_email_id_key UNIQUE (email_id);


--
-- Name: competitor_email_analysis competitor_email_analysis_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.competitor_email_analysis
    ADD CONSTRAINT competitor_email_analysis_pkey PRIMARY KEY (id);


--
-- Name: competitor_emails competitor_emails_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.competitor_emails
    ADD CONSTRAINT competitor_emails_pkey PRIMARY KEY (id);


--
-- Name: competitor_funnel_pages competitor_funnel_pages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.competitor_funnel_pages
    ADD CONSTRAINT competitor_funnel_pages_pkey PRIMARY KEY (id);


--
-- Name: competitor_optin_page_analysis competitor_optin_page_analysis_competitor_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.competitor_optin_page_analysis
    ADD CONSTRAINT competitor_optin_page_analysis_competitor_id_key UNIQUE (competitor_id);


--
-- Name: competitor_optin_page_analysis competitor_optin_page_analysis_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.competitor_optin_page_analysis
    ADD CONSTRAINT competitor_optin_page_analysis_pkey PRIMARY KEY (id);


--
-- Name: competitors competitors_monitoring_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.competitors
    ADD CONSTRAINT competitors_monitoring_email_key UNIQUE (monitoring_email);


--
-- Name: competitors competitors_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.competitors
    ADD CONSTRAINT competitors_pkey PRIMARY KEY (id);


--
-- Name: content_calendar_projects content_calendar_projects_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.content_calendar_projects
    ADD CONSTRAINT content_calendar_projects_pkey PRIMARY KEY (id);


--
-- Name: content_calendars content_calendars_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.content_calendars
    ADD CONSTRAINT content_calendars_pkey PRIMARY KEY (id);


--
-- Name: conversations conversations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conversations
    ADD CONSTRAINT conversations_pkey PRIMARY KEY (id);


--
-- Name: credit_purchases credit_purchases_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.credit_purchases
    ADD CONSTRAINT credit_purchases_pkey PRIMARY KEY (id);


--
-- Name: custom_categories custom_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.custom_categories
    ADD CONSTRAINT custom_categories_pkey PRIMARY KEY (id);


--
-- Name: custom_categories custom_categories_user_id_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.custom_categories
    ADD CONSTRAINT custom_categories_user_id_name_key UNIQUE (user_id, name);


--
-- Name: direct_messages direct_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.direct_messages
    ADD CONSTRAINT direct_messages_pkey PRIMARY KEY (id);


--
-- Name: dm_conversations dm_conversations_participant_1_participant_2_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.dm_conversations
    ADD CONSTRAINT dm_conversations_participant_1_participant_2_key UNIQUE (participant_1, participant_2);


--
-- Name: dm_conversations dm_conversations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.dm_conversations
    ADD CONSTRAINT dm_conversations_pkey PRIMARY KEY (id);


--
-- Name: ebook_projects ebook_projects_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ebook_projects
    ADD CONSTRAINT ebook_projects_pkey PRIMARY KEY (id);


--
-- Name: ebook_projects ebook_projects_share_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ebook_projects
    ADD CONSTRAINT ebook_projects_share_slug_key UNIQUE (share_slug);


--
-- Name: email_comparisons email_comparisons_my_email_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email_comparisons
    ADD CONSTRAINT email_comparisons_my_email_id_key UNIQUE (my_email_id);


--
-- Name: email_comparisons email_comparisons_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email_comparisons
    ADD CONSTRAINT email_comparisons_pkey PRIMARY KEY (id);


--
-- Name: email_projects email_projects_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email_projects
    ADD CONSTRAINT email_projects_pkey PRIMARY KEY (id);


--
-- Name: email_sequences email_sequences_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email_sequences
    ADD CONSTRAINT email_sequences_pkey PRIMARY KEY (id);


--
-- Name: form_submissions form_submissions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.form_submissions
    ADD CONSTRAINT form_submissions_pkey PRIMARY KEY (id);


--
-- Name: forum_categories forum_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.forum_categories
    ADD CONSTRAINT forum_categories_pkey PRIMARY KEY (id);


--
-- Name: forum_categories forum_categories_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.forum_categories
    ADD CONSTRAINT forum_categories_slug_key UNIQUE (slug);


--
-- Name: forum_replies forum_replies_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.forum_replies
    ADD CONSTRAINT forum_replies_pkey PRIMARY KEY (id);


--
-- Name: forum_threads forum_threads_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.forum_threads
    ADD CONSTRAINT forum_threads_pkey PRIMARY KEY (id);


--
-- Name: forum_votes forum_votes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.forum_votes
    ADD CONSTRAINT forum_votes_pkey PRIMARY KEY (id);


--
-- Name: forum_votes forum_votes_user_id_reply_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.forum_votes
    ADD CONSTRAINT forum_votes_user_id_reply_id_key UNIQUE (user_id, reply_id);


--
-- Name: forum_votes forum_votes_user_id_thread_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.forum_votes
    ADD CONSTRAINT forum_votes_user_id_thread_id_key UNIQUE (user_id, thread_id);


--
-- Name: frameworks frameworks_framework_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.frameworks
    ADD CONSTRAINT frameworks_framework_name_key UNIQUE (framework_name);


--
-- Name: frameworks frameworks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.frameworks
    ADD CONSTRAINT frameworks_pkey PRIMARY KEY (id);


--
-- Name: fsaos_assertion_jti fsaos_assertion_jti_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fsaos_assertion_jti
    ADD CONSTRAINT fsaos_assertion_jti_pkey PRIMARY KEY (jti);


--
-- Name: fsaos_backfill_run fsaos_backfill_run_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fsaos_backfill_run
    ADD CONSTRAINT fsaos_backfill_run_pkey PRIMARY KEY (id);


--
-- Name: fsaos_dedupe_backup_20260805 fsaos_dedupe_backup_20260805_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fsaos_dedupe_backup_20260805
    ADD CONSTRAINT fsaos_dedupe_backup_20260805_pkey PRIMARY KEY (backup_id);


--
-- Name: fsaos_ingest_config fsaos_ingest_config_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fsaos_ingest_config
    ADD CONSTRAINT fsaos_ingest_config_pkey PRIMARY KEY (key);


--
-- Name: fsaos_ingest_dlq fsaos_ingest_dlq_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fsaos_ingest_dlq
    ADD CONSTRAINT fsaos_ingest_dlq_pkey PRIMARY KEY (id);


--
-- Name: fsaos_url_map fsaos_url_map_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fsaos_url_map
    ADD CONSTRAINT fsaos_url_map_pkey PRIMARY KEY (table_name);


--
-- Name: funnel_blueprint_projects funnel_blueprint_projects_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.funnel_blueprint_projects
    ADD CONSTRAINT funnel_blueprint_projects_pkey PRIMARY KEY (id);


--
-- Name: funnel_blueprint_sections funnel_blueprint_sections_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.funnel_blueprint_sections
    ADD CONSTRAINT funnel_blueprint_sections_pkey PRIMARY KEY (id);


--
-- Name: gamma_generations gamma_generations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.gamma_generations
    ADD CONSTRAINT gamma_generations_pkey PRIMARY KEY (id);


--
-- Name: ghl_sync_logs ghl_sync_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ghl_sync_logs
    ADD CONSTRAINT ghl_sync_logs_pkey PRIMARY KEY (id);


--
-- Name: hire_postings hire_postings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hire_postings
    ADD CONSTRAINT hire_postings_pkey PRIMARY KEY (id);


--
-- Name: image_packs image_packs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.image_packs
    ADD CONSTRAINT image_packs_pkey PRIMARY KEY (id);


--
-- Name: image_tags image_tags_image_id_tag_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.image_tags
    ADD CONSTRAINT image_tags_image_id_tag_key UNIQUE (image_id, tag);


--
-- Name: image_tags image_tags_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.image_tags
    ADD CONSTRAINT image_tags_pkey PRIMARY KEY (id);


--
-- Name: improvement_tracking improvement_tracking_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.improvement_tracking
    ADD CONSTRAINT improvement_tracking_pkey PRIMARY KEY (id);


--
-- Name: invite_code_usage invite_code_usage_invite_code_id_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invite_code_usage
    ADD CONSTRAINT invite_code_usage_invite_code_id_user_id_key UNIQUE (invite_code_id, user_id);


--
-- Name: invite_code_usage invite_code_usage_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invite_code_usage
    ADD CONSTRAINT invite_code_usage_pkey PRIMARY KEY (id);


--
-- Name: invite_codes invite_codes_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invite_codes
    ADD CONSTRAINT invite_codes_code_key UNIQUE (code);


--
-- Name: invite_codes invite_codes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invite_codes
    ADD CONSTRAINT invite_codes_pkey PRIMARY KEY (id);


--
-- Name: invite_requests invite_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invite_requests
    ADD CONSTRAINT invite_requests_pkey PRIMARY KEY (id);


--
-- Name: knowledge_base_chunks knowledge_base_chunks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_base_chunks
    ADD CONSTRAINT knowledge_base_chunks_pkey PRIMARY KEY (id);


--
-- Name: knowledge_base_documents knowledge_base_documents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_base_documents
    ADD CONSTRAINT knowledge_base_documents_pkey PRIMARY KEY (id);


--
-- Name: knowledge_bases knowledge_bases_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_bases
    ADD CONSTRAINT knowledge_bases_pkey PRIMARY KEY (id);


--
-- Name: landing_page_analysis landing_page_analysis_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.landing_page_analysis
    ADD CONSTRAINT landing_page_analysis_pkey PRIMARY KEY (id);


--
-- Name: landing_page_domains landing_page_domains_domain_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.landing_page_domains
    ADD CONSTRAINT landing_page_domains_domain_key UNIQUE (domain);


--
-- Name: landing_page_domains landing_page_domains_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.landing_page_domains
    ADD CONSTRAINT landing_page_domains_pkey PRIMARY KEY (id);


--
-- Name: landing_page_projects landing_page_projects_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.landing_page_projects
    ADD CONSTRAINT landing_page_projects_pkey PRIMARY KEY (id);


--
-- Name: lead_magnet_projects lead_magnet_projects_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lead_magnet_projects
    ADD CONSTRAINT lead_magnet_projects_pkey PRIMARY KEY (id);


--
-- Name: messages messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_pkey PRIMARY KEY (id);


--
-- Name: morph_styles morph_styles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.morph_styles
    ADD CONSTRAINT morph_styles_pkey PRIMARY KEY (id);


--
-- Name: music_tracks music_tracks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.music_tracks
    ADD CONSTRAINT music_tracks_pkey PRIMARY KEY (id);


--
-- Name: my_email_analysis my_email_analysis_my_email_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.my_email_analysis
    ADD CONSTRAINT my_email_analysis_my_email_id_key UNIQUE (my_email_id);


--
-- Name: my_email_analysis my_email_analysis_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.my_email_analysis
    ADD CONSTRAINT my_email_analysis_pkey PRIMARY KEY (id);


--
-- Name: my_emails my_emails_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.my_emails
    ADD CONSTRAINT my_emails_pkey PRIMARY KEY (id);


--
-- Name: newsletter_projects newsletter_projects_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.newsletter_projects
    ADD CONSTRAINT newsletter_projects_pkey PRIMARY KEY (id);


--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);


--
-- Name: offer_emails offer_emails_offer_id_email_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.offer_emails
    ADD CONSTRAINT offer_emails_offer_id_email_id_key UNIQUE (offer_id, email_id);


--
-- Name: offer_emails offer_emails_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.offer_emails
    ADD CONSTRAINT offer_emails_pkey PRIMARY KEY (id);


--
-- Name: offers offers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.offers
    ADD CONSTRAINT offers_pkey PRIMARY KEY (id);


--
-- Name: old_users old_users_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.old_users
    ADD CONSTRAINT old_users_email_key UNIQUE (email);


--
-- Name: old_users old_users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.old_users
    ADD CONSTRAINT old_users_pkey PRIMARY KEY (id);


--
-- Name: pack_items pack_items_pack_id_image_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pack_items
    ADD CONSTRAINT pack_items_pack_id_image_id_key UNIQUE (pack_id, image_id);


--
-- Name: pack_items pack_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pack_items
    ADD CONSTRAINT pack_items_pkey PRIMARY KEY (id);


--
-- Name: password_reset_tokens password_reset_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.password_reset_tokens
    ADD CONSTRAINT password_reset_tokens_pkey PRIMARY KEY (id);


--
-- Name: password_reset_tokens password_reset_tokens_token_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.password_reset_tokens
    ADD CONSTRAINT password_reset_tokens_token_key UNIQUE (token);


--
-- Name: pending_music_jobs pending_music_jobs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pending_music_jobs
    ADD CONSTRAINT pending_music_jobs_pkey PRIMARY KEY (id);


--
-- Name: pending_video_jobs pending_video_jobs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pending_video_jobs
    ADD CONSTRAINT pending_video_jobs_pkey PRIMARY KEY (id);


--
-- Name: persona_projects persona_projects_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.persona_projects
    ADD CONSTRAINT persona_projects_pkey PRIMARY KEY (id);


--
-- Name: post_comments post_comments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.post_comments
    ADD CONSTRAINT post_comments_pkey PRIMARY KEY (id);


--
-- Name: post_reactions post_reactions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.post_reactions
    ADD CONSTRAINT post_reactions_pkey PRIMARY KEY (id);


--
-- Name: post_reactions post_reactions_post_id_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.post_reactions
    ADD CONSTRAINT post_reactions_post_id_user_id_key UNIQUE (post_id, user_id);


--
-- Name: profiles profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);


--
-- Name: prompt_comments prompt_comments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prompt_comments
    ADD CONSTRAINT prompt_comments_pkey PRIMARY KEY (id);


--
-- Name: prompt_ratings prompt_ratings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prompt_ratings
    ADD CONSTRAINT prompt_ratings_pkey PRIMARY KEY (id);


--
-- Name: prompt_ratings prompt_ratings_prompt_id_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prompt_ratings
    ADD CONSTRAINT prompt_ratings_prompt_id_user_id_key UNIQUE (prompt_id, user_id);


--
-- Name: prompts prompts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prompts
    ADD CONSTRAINT prompts_pkey PRIMARY KEY (id);


--
-- Name: prompts prompts_share_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prompts
    ADD CONSTRAINT prompts_share_slug_key UNIQUE (share_slug);


--
-- Name: recommendations_given recommendations_given_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recommendations_given
    ADD CONSTRAINT recommendations_given_pkey PRIMARY KEY (id);


--
-- Name: remembered_messages remembered_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.remembered_messages
    ADD CONSTRAINT remembered_messages_pkey PRIMARY KEY (id);


--
-- Name: remembered_messages remembered_messages_user_id_message_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.remembered_messages
    ADD CONSTRAINT remembered_messages_user_id_message_id_key UNIQUE (user_id, message_id);


--
-- Name: scraper_projects scraper_projects_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.scraper_projects
    ADD CONSTRAINT scraper_projects_pkey PRIMARY KEY (id);


--
-- Name: sequence_emails sequence_emails_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sequence_emails
    ADD CONSTRAINT sequence_emails_pkey PRIMARY KEY (id);


--
-- Name: subscription_plans subscription_plans_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subscription_plans
    ADD CONSTRAINT subscription_plans_pkey PRIMARY KEY (id);


--
-- Name: subscription_plans subscription_plans_tier_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subscription_plans
    ADD CONSTRAINT subscription_plans_tier_key UNIQUE (tier);


--
-- Name: suggestion_comments suggestion_comments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.suggestion_comments
    ADD CONSTRAINT suggestion_comments_pkey PRIMARY KEY (id);


--
-- Name: suggestions suggestions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.suggestions
    ADD CONSTRAINT suggestions_pkey PRIMARY KEY (id);


--
-- Name: tool_conversations tool_conversations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tool_conversations
    ADD CONSTRAINT tool_conversations_pkey PRIMARY KEY (id);


--
-- Name: tool_messages tool_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tool_messages
    ADD CONSTRAINT tool_messages_pkey PRIMARY KEY (id);


--
-- Name: tools tools_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tools
    ADD CONSTRAINT tools_pkey PRIMARY KEY (id);


--
-- Name: top_prompts top_prompts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.top_prompts
    ADD CONSTRAINT top_prompts_pkey PRIMARY KEY (id);


--
-- Name: trained_loras trained_loras_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.trained_loras
    ADD CONSTRAINT trained_loras_pkey PRIMARY KEY (id);


--
-- Name: transcriptions transcriptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transcriptions
    ADD CONSTRAINT transcriptions_pkey PRIMARY KEY (id);


--
-- Name: music_tracks unique_original_track_per_user; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.music_tracks
    ADD CONSTRAINT unique_original_track_per_user UNIQUE (original_track_id, user_id);


--
-- Name: usage_logs usage_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usage_logs
    ADD CONSTRAINT usage_logs_pkey PRIMARY KEY (id);


--
-- Name: user_badges user_badges_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_badges
    ADD CONSTRAINT user_badges_pkey PRIMARY KEY (id);


--
-- Name: user_badges user_badges_user_id_badge_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_badges
    ADD CONSTRAINT user_badges_user_id_badge_id_key UNIQUE (user_id, badge_id);


--
-- Name: user_comparison_settings user_comparison_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_comparison_settings
    ADD CONSTRAINT user_comparison_settings_pkey PRIMARY KEY (id);


--
-- Name: user_comparison_settings user_comparison_settings_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_comparison_settings
    ADD CONSTRAINT user_comparison_settings_user_id_key UNIQUE (user_id);


--
-- Name: user_connected_accounts user_connected_accounts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_connected_accounts
    ADD CONSTRAINT user_connected_accounts_pkey PRIMARY KEY (id);


--
-- Name: user_connected_accounts user_connected_accounts_user_id_platform_account_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_connected_accounts
    ADD CONSTRAINT user_connected_accounts_user_id_platform_account_id_key UNIQUE (user_id, platform, account_id);


--
-- Name: user_follows user_follows_follower_id_following_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_follows
    ADD CONSTRAINT user_follows_follower_id_following_id_key UNIQUE (follower_id, following_id);


--
-- Name: user_follows user_follows_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_follows
    ADD CONSTRAINT user_follows_pkey PRIMARY KEY (id);


--
-- Name: user_gamma_plans user_gamma_plans_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_gamma_plans
    ADD CONSTRAINT user_gamma_plans_pkey PRIMARY KEY (user_id);


--
-- Name: user_goals user_goals_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_goals
    ADD CONSTRAINT user_goals_pkey PRIMARY KEY (id);


--
-- Name: user_images_base64_backup user_images_base64_backup_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_images_base64_backup
    ADD CONSTRAINT user_images_base64_backup_pkey PRIMARY KEY (id);


--
-- Name: user_images user_images_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_images
    ADD CONSTRAINT user_images_pkey PRIMARY KEY (id);


--
-- Name: user_images user_images_share_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_images
    ADD CONSTRAINT user_images_share_slug_key UNIQUE (share_slug);


--
-- Name: user_integrations user_integrations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_integrations
    ADD CONSTRAINT user_integrations_pkey PRIMARY KEY (id);


--
-- Name: user_integrations user_integrations_user_id_integration_type_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_integrations
    ADD CONSTRAINT user_integrations_user_id_integration_type_key UNIQUE (user_id, integration_type);


--
-- Name: user_late_profiles user_late_profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_late_profiles
    ADD CONSTRAINT user_late_profiles_pkey PRIMARY KEY (id);


--
-- Name: user_late_profiles user_late_profiles_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_late_profiles
    ADD CONSTRAINT user_late_profiles_user_id_key UNIQUE (user_id);


--
-- Name: user_roles user_roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_pkey PRIMARY KEY (id);


--
-- Name: user_roles user_roles_user_id_role_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_user_id_role_key UNIQUE (user_id, role);


--
-- Name: user_scheduled_posts user_scheduled_posts_late_post_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_scheduled_posts
    ADD CONSTRAINT user_scheduled_posts_late_post_id_key UNIQUE (late_post_id);


--
-- Name: user_scheduled_posts user_scheduled_posts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_scheduled_posts
    ADD CONSTRAINT user_scheduled_posts_pkey PRIMARY KEY (id);


--
-- Name: user_streaks user_streaks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_streaks
    ADD CONSTRAINT user_streaks_pkey PRIMARY KEY (id);


--
-- Name: user_streaks user_streaks_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_streaks
    ADD CONSTRAINT user_streaks_user_id_key UNIQUE (user_id);


--
-- Name: user_subscriptions user_subscriptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_subscriptions
    ADD CONSTRAINT user_subscriptions_pkey PRIMARY KEY (id);


--
-- Name: user_subscriptions user_subscriptions_stripe_subscription_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_subscriptions
    ADD CONSTRAINT user_subscriptions_stripe_subscription_id_key UNIQUE (stripe_subscription_id);


--
-- Name: user_video_plans user_video_plans_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_video_plans
    ADD CONSTRAINT user_video_plans_pkey PRIMARY KEY (user_id);


--
-- Name: user_videos user_videos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_videos
    ADD CONSTRAINT user_videos_pkey PRIMARY KEY (id);


--
-- Name: user_videos user_videos_share_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_videos
    ADD CONSTRAINT user_videos_share_slug_key UNIQUE (share_slug);


--
-- Name: user_xp user_xp_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_xp
    ADD CONSTRAINT user_xp_pkey PRIMARY KEY (id);


--
-- Name: user_xp user_xp_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_xp
    ADD CONSTRAINT user_xp_user_id_key UNIQUE (user_id);


--
-- Name: vsl_projects vsl_projects_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vsl_projects
    ADD CONSTRAINT vsl_projects_pkey PRIMARY KEY (id);


--
-- Name: vsl_projects vsl_projects_share_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vsl_projects
    ADD CONSTRAINT vsl_projects_share_slug_key UNIQUE (share_slug);


--
-- Name: waitlist waitlist_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.waitlist
    ADD CONSTRAINT waitlist_email_key UNIQUE (email);


--
-- Name: waitlist waitlist_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.waitlist
    ADD CONSTRAINT waitlist_pkey PRIMARY KEY (id);


--
-- Name: workspace_invites workspace_invites_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workspace_invites
    ADD CONSTRAINT workspace_invites_pkey PRIMARY KEY (id);


--
-- Name: workspace_members workspace_members_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workspace_members
    ADD CONSTRAINT workspace_members_pkey PRIMARY KEY (id);


--
-- Name: workspace_members workspace_members_workspace_id_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workspace_members
    ADD CONSTRAINT workspace_members_workspace_id_user_id_key UNIQUE (workspace_id, user_id);


--
-- Name: workspaces workspaces_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workspaces
    ADD CONSTRAINT workspaces_pkey PRIMARY KEY (id);


--
-- Name: xp_transactions xp_transactions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.xp_transactions
    ADD CONSTRAINT xp_transactions_pkey PRIMARY KEY (id);


--
-- Name: youtube_script_projects youtube_script_projects_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.youtube_script_projects
    ADD CONSTRAINT youtube_script_projects_pkey PRIMARY KEY (id);


--
-- Name: ai_job_owners_user_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ai_job_owners_user_id_idx ON public.ai_job_owners USING btree (user_id);


--
-- Name: auth_users_audit_time_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX auth_users_audit_time_idx ON public.auth_users_audit USING btree (occurred_at DESC);


--
-- Name: auth_users_audit_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX auth_users_audit_user_idx ON public.auth_users_audit USING btree (user_id);


--
-- Name: competitor_emails_external_id_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX competitor_emails_external_id_unique ON public.competitor_emails USING btree (competitor_id, external_email_id) WHERE (external_email_id IS NOT NULL);


--
-- Name: fsaos_assertion_jti_seen_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX fsaos_assertion_jti_seen_at_idx ON public.fsaos_assertion_jti USING btree (seen_at);


--
-- Name: idx_activity_feed_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_activity_feed_created_at ON public.activity_feed USING btree (created_at DESC);


--
-- Name: idx_activity_feed_public; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_activity_feed_public ON public.activity_feed USING btree (is_public, created_at DESC);


--
-- Name: idx_activity_feed_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_activity_feed_user_id ON public.activity_feed USING btree (user_id);


--
-- Name: idx_campaign_emails_campaign_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_campaign_emails_campaign_id ON public.campaign_emails USING btree (campaign_id);


--
-- Name: idx_campaigns_kb_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_campaigns_kb_id ON public.campaigns USING btree (kb_id);


--
-- Name: idx_campaigns_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_campaigns_status ON public.campaigns USING btree (status);


--
-- Name: idx_campaigns_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_campaigns_user_id ON public.campaigns USING btree (user_id);


--
-- Name: idx_campaigns_workspace_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_campaigns_workspace_id ON public.campaigns USING btree (workspace_id);


--
-- Name: idx_challenge_progress_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_challenge_progress_user ON public.challenge_progress USING btree (user_id);


--
-- Name: idx_challenges_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_challenges_active ON public.challenges USING btree (is_active, ends_at);


--
-- Name: idx_chat_jobs_conversation; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_chat_jobs_conversation ON public.chat_jobs USING btree (conversation_id);


--
-- Name: idx_chat_jobs_queued; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_chat_jobs_queued ON public.chat_jobs USING btree (status, created_at) WHERE (status = 'queued'::text);


--
-- Name: idx_chat_jobs_user_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_chat_jobs_user_status ON public.chat_jobs USING btree (user_id, status);


--
-- Name: idx_chat_memory_message_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_chat_memory_message_id ON public.chat_memory USING btree (original_message_id);


--
-- Name: idx_chat_memory_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_chat_memory_user_id ON public.chat_memory USING btree (user_id);


--
-- Name: idx_coloring_book_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_coloring_book_user_id ON public.coloring_book_projects USING btree (user_id, created_at DESC);


--
-- Name: idx_community_libraries_pack_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_community_libraries_pack_id ON public.community_libraries USING btree (pack_id);


--
-- Name: idx_community_posts_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_community_posts_created ON public.community_posts USING btree (created_at DESC);


--
-- Name: idx_community_posts_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_community_posts_user ON public.community_posts USING btree (user_id);


--
-- Name: idx_competitor_email_analysis_email; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_competitor_email_analysis_email ON public.competitor_email_analysis USING btree (email_id);


--
-- Name: idx_competitor_emails_competitor; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_competitor_emails_competitor ON public.competitor_emails USING btree (competitor_id);


--
-- Name: idx_competitor_emails_send_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_competitor_emails_send_date ON public.competitor_emails USING btree (send_datetime DESC);


--
-- Name: idx_competitor_funnel_pages_competitor_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_competitor_funnel_pages_competitor_id ON public.competitor_funnel_pages USING btree (competitor_id);


--
-- Name: idx_competitor_funnel_pages_sequence; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_competitor_funnel_pages_sequence ON public.competitor_funnel_pages USING btree (competitor_id, sequence_order);


--
-- Name: idx_competitor_optin_page_analysis_competitor_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_competitor_optin_page_analysis_competitor_id ON public.competitor_optin_page_analysis USING btree (competitor_id);


--
-- Name: idx_competitors_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_competitors_user ON public.competitors USING btree (user_id);


--
-- Name: idx_content_calendar_projects_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_content_calendar_projects_user ON public.content_calendar_projects USING btree (user_id);


--
-- Name: idx_content_calendars_project_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_content_calendars_project_id ON public.content_calendars USING btree (project_id);


--
-- Name: idx_content_calendars_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_content_calendars_user_id ON public.content_calendars USING btree (user_id, created_at DESC);


--
-- Name: idx_conversations_deleted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_conversations_deleted_at ON public.conversations USING btree (deleted_at) WHERE (deleted_at IS NULL);


--
-- Name: idx_conversations_updated_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_conversations_updated_at ON public.conversations USING btree (updated_at DESC);


--
-- Name: idx_conversations_user_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_conversations_user_active ON public.conversations USING btree (user_id, updated_at DESC) WHERE (deleted_at IS NULL);


--
-- Name: idx_conversations_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_conversations_user_id ON public.conversations USING btree (user_id);


--
-- Name: idx_custom_categories_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_custom_categories_user_id ON public.custom_categories USING btree (user_id);


--
-- Name: idx_direct_messages_conversation; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_direct_messages_conversation ON public.direct_messages USING btree (conversation_id, created_at DESC);


--
-- Name: idx_direct_messages_unread; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_direct_messages_unread ON public.direct_messages USING btree (conversation_id, read_at) WHERE (read_at IS NULL);


--
-- Name: idx_dm_conversations_participants; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_dm_conversations_participants ON public.dm_conversations USING btree (participant_1, participant_2);


--
-- Name: idx_ebook_projects_is_public; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ebook_projects_is_public ON public.ebook_projects USING btree (is_public) WHERE (is_public = true);


--
-- Name: idx_ebook_projects_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ebook_projects_user_id ON public.ebook_projects USING btree (user_id, created_at DESC);


--
-- Name: idx_email_comparisons_my_email; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_email_comparisons_my_email ON public.email_comparisons USING btree (my_email_id);


--
-- Name: idx_email_projects_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_email_projects_created_at ON public.email_projects USING btree (created_at DESC);


--
-- Name: idx_email_projects_kb_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_email_projects_kb_id ON public.email_projects USING btree (kb_id);


--
-- Name: idx_email_projects_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_email_projects_user_id ON public.email_projects USING btree (user_id);


--
-- Name: idx_email_sequences_is_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_email_sequences_is_active ON public.email_sequences USING btree (is_active);


--
-- Name: idx_email_sequences_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_email_sequences_user_id ON public.email_sequences USING btree (user_id);


--
-- Name: idx_email_sequences_workspace_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_email_sequences_workspace_id ON public.email_sequences USING btree (workspace_id);


--
-- Name: idx_form_submissions_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_form_submissions_created ON public.form_submissions USING btree (created_at DESC);


--
-- Name: idx_form_submissions_email; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_form_submissions_email ON public.form_submissions USING btree (email);


--
-- Name: idx_form_submissions_landing_page; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_form_submissions_landing_page ON public.form_submissions USING btree (landing_page_id);


--
-- Name: idx_form_submissions_lead_magnet; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_form_submissions_lead_magnet ON public.form_submissions USING btree (lead_magnet_id);


--
-- Name: idx_forum_replies_thread; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_forum_replies_thread ON public.forum_replies USING btree (thread_id, created_at);


--
-- Name: idx_forum_threads_category; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_forum_threads_category ON public.forum_threads USING btree (category_id, created_at DESC);


--
-- Name: idx_forum_threads_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_forum_threads_user ON public.forum_threads USING btree (user_id);


--
-- Name: idx_funnel_blueprint_projects_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_funnel_blueprint_projects_status ON public.funnel_blueprint_projects USING btree (status);


--
-- Name: idx_funnel_blueprint_projects_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_funnel_blueprint_projects_user_id ON public.funnel_blueprint_projects USING btree (user_id);


--
-- Name: idx_funnel_blueprint_sections_project_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_funnel_blueprint_sections_project_id ON public.funnel_blueprint_sections USING btree (project_id);


--
-- Name: idx_funnel_blueprint_sections_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_funnel_blueprint_sections_type ON public.funnel_blueprint_sections USING btree (section_type);


--
-- Name: idx_gamma_generations_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_gamma_generations_user_id ON public.gamma_generations USING btree (user_id, created_at DESC);


--
-- Name: idx_image_packs_is_published; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_image_packs_is_published ON public.image_packs USING btree (is_published);


--
-- Name: idx_image_packs_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_image_packs_user_id ON public.image_packs USING btree (user_id);


--
-- Name: idx_image_tags_image_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_image_tags_image_id ON public.image_tags USING btree (image_id);


--
-- Name: idx_image_tags_tag; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_image_tags_tag ON public.image_tags USING btree (tag);


--
-- Name: idx_improvement_tracking_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_improvement_tracking_date ON public.improvement_tracking USING btree (measurement_date DESC);


--
-- Name: idx_improvement_tracking_metric; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_improvement_tracking_metric ON public.improvement_tracking USING btree (metric_name);


--
-- Name: idx_improvement_tracking_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_improvement_tracking_user ON public.improvement_tracking USING btree (user_id);


--
-- Name: idx_kb_documents_kb_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_kb_documents_kb_id ON public.knowledge_base_documents USING btree (kb_id);


--
-- Name: idx_knowledge_bases_brand_voice_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_knowledge_bases_brand_voice_id ON public.knowledge_bases USING btree (brand_voice_id);


--
-- Name: idx_knowledge_bases_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_knowledge_bases_user_id ON public.knowledge_bases USING btree (user_id);


--
-- Name: idx_landing_page_analysis_cta_url; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_landing_page_analysis_cta_url ON public.landing_page_analysis USING btree (cta_url);


--
-- Name: idx_landing_page_analysis_email_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_landing_page_analysis_email_id ON public.landing_page_analysis USING btree (email_id);


--
-- Name: idx_messages_conversation_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_messages_conversation_created ON public.messages USING btree (conversation_id, created_at DESC);


--
-- Name: idx_messages_conversation_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_messages_conversation_id ON public.messages USING btree (conversation_id);


--
-- Name: idx_messages_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_messages_created_at ON public.messages USING btree (created_at);


--
-- Name: idx_music_tracks_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_music_tracks_created_at ON public.music_tracks USING btree (created_at DESC);


--
-- Name: idx_music_tracks_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_music_tracks_user_id ON public.music_tracks USING btree (user_id);


--
-- Name: idx_my_email_analysis_email; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_my_email_analysis_email ON public.my_email_analysis USING btree (my_email_id);


--
-- Name: idx_my_emails_analyzed; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_my_emails_analyzed ON public.my_emails USING btree (is_analyzed);


--
-- Name: idx_my_emails_send_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_my_emails_send_date ON public.my_emails USING btree (send_datetime DESC);


--
-- Name: idx_my_emails_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_my_emails_user ON public.my_emails USING btree (user_id);


--
-- Name: idx_newsletter_projects_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_newsletter_projects_user_id ON public.newsletter_projects USING btree (user_id);


--
-- Name: idx_offer_emails_email; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_offer_emails_email ON public.offer_emails USING btree (email_id);


--
-- Name: idx_offer_emails_offer; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_offer_emails_offer ON public.offer_emails USING btree (offer_id);


--
-- Name: idx_offers_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_offers_active ON public.offers USING btree (is_active);


--
-- Name: idx_offers_competitor; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_offers_competitor ON public.offers USING btree (competitor_id);


--
-- Name: idx_old_users_email; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_old_users_email ON public.old_users USING btree (email);


--
-- Name: idx_old_users_is_migrated; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_old_users_is_migrated ON public.old_users USING btree (is_migrated);


--
-- Name: idx_pack_items_pack_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pack_items_pack_id ON public.pack_items USING btree (pack_id);


--
-- Name: idx_password_reset_tokens_token; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_password_reset_tokens_token ON public.password_reset_tokens USING btree (token);


--
-- Name: idx_pending_music_jobs_user_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pending_music_jobs_user_status ON public.pending_music_jobs USING btree (user_id, status);


--
-- Name: idx_pending_video_jobs_request_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pending_video_jobs_request_id ON public.pending_video_jobs USING btree (request_id);


--
-- Name: idx_pending_video_jobs_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pending_video_jobs_status ON public.pending_video_jobs USING btree (status);


--
-- Name: idx_pending_video_jobs_task_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pending_video_jobs_task_id ON public.pending_video_jobs USING btree (task_id);


--
-- Name: idx_pending_video_jobs_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pending_video_jobs_user_id ON public.pending_video_jobs USING btree (user_id);


--
-- Name: idx_pending_video_jobs_user_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pending_video_jobs_user_status ON public.pending_video_jobs USING btree (user_id, status, created_at DESC);


--
-- Name: idx_post_reactions_post; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_post_reactions_post ON public.post_reactions USING btree (post_id);


--
-- Name: idx_profiles_signup_source; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_profiles_signup_source ON public.profiles USING btree (signup_source);


--
-- Name: idx_prompt_comments_prompt; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_prompt_comments_prompt ON public.prompt_comments USING btree (prompt_id, created_at);


--
-- Name: idx_prompts_average_rating; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_prompts_average_rating ON public.prompts USING btree (average_rating DESC);


--
-- Name: idx_prompts_copy_count; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_prompts_copy_count ON public.prompts USING btree (copy_count DESC);


--
-- Name: idx_prompts_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_prompts_created_at ON public.prompts USING btree (created_at DESC);


--
-- Name: idx_prompts_rating_count; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_prompts_rating_count ON public.prompts USING btree (rating_count DESC);


--
-- Name: idx_prompts_share_slug; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_prompts_share_slug ON public.prompts USING btree (share_slug) WHERE (share_slug IS NOT NULL);


--
-- Name: idx_prompts_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_prompts_user_id ON public.prompts USING btree (user_id);


--
-- Name: idx_prompts_workspace; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_prompts_workspace ON public.prompts USING btree (workspace_id);


--
-- Name: idx_recommendations_my_email; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_recommendations_my_email ON public.recommendations_given USING btree (my_email_id);


--
-- Name: idx_recommendations_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_recommendations_status ON public.recommendations_given USING btree (status);


--
-- Name: idx_remembered_messages_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_remembered_messages_user_id ON public.remembered_messages USING btree (user_id);


--
-- Name: idx_scraper_projects_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_scraper_projects_user_id ON public.scraper_projects USING btree (user_id);


--
-- Name: idx_sequence_emails_email_project_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sequence_emails_email_project_id ON public.sequence_emails USING btree (email_project_id);


--
-- Name: idx_sequence_emails_sequence_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sequence_emails_sequence_id ON public.sequence_emails USING btree (sequence_id);


--
-- Name: idx_sequence_emails_step_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sequence_emails_step_order ON public.sequence_emails USING btree (step_order);


--
-- Name: idx_suggestion_comments_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_suggestion_comments_created_at ON public.suggestion_comments USING btree (created_at DESC);


--
-- Name: idx_suggestion_comments_suggestion_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_suggestion_comments_suggestion_id ON public.suggestion_comments USING btree (suggestion_id);


--
-- Name: idx_suggestions_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_suggestions_created_at ON public.suggestions USING btree (created_at DESC);


--
-- Name: idx_suggestions_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_suggestions_status ON public.suggestions USING btree (status);


--
-- Name: idx_suggestions_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_suggestions_user_id ON public.suggestions USING btree (user_id);


--
-- Name: idx_tool_conversations_user_tool; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tool_conversations_user_tool ON public.tool_conversations USING btree (user_id, tool_id);


--
-- Name: idx_tool_messages_conversation; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tool_messages_conversation ON public.tool_messages USING btree (conversation_id);


--
-- Name: idx_trained_loras_workspace; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_trained_loras_workspace ON public.trained_loras USING btree (workspace_id);


--
-- Name: idx_usage_logs_cost; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_usage_logs_cost ON public.usage_logs USING btree (estimated_cost_usd DESC);


--
-- Name: idx_usage_logs_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_usage_logs_created_at ON public.usage_logs USING btree (created_at);


--
-- Name: idx_usage_logs_feature_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_usage_logs_feature_type ON public.usage_logs USING btree (feature_type);


--
-- Name: idx_usage_logs_model; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_usage_logs_model ON public.usage_logs USING btree (model_used);


--
-- Name: idx_usage_logs_user_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_usage_logs_user_created ON public.usage_logs USING btree (user_id, created_at DESC);


--
-- Name: idx_usage_logs_user_feature_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_usage_logs_user_feature_date ON public.usage_logs USING btree (user_id, feature_type, created_at DESC);


--
-- Name: idx_usage_logs_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_usage_logs_user_id ON public.usage_logs USING btree (user_id);


--
-- Name: idx_user_badges_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_badges_user_id ON public.user_badges USING btree (user_id);


--
-- Name: idx_user_comparison_settings_email; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_user_comparison_settings_email ON public.user_comparison_settings USING btree (my_email_address) WHERE (my_email_address IS NOT NULL);


--
-- Name: idx_user_comparison_settings_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_comparison_settings_user ON public.user_comparison_settings USING btree (user_id);


--
-- Name: idx_user_follows_follower; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_follows_follower ON public.user_follows USING btree (follower_id);


--
-- Name: idx_user_follows_following; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_follows_following ON public.user_follows USING btree (following_id);


--
-- Name: idx_user_goals_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_goals_status ON public.user_goals USING btree (status);


--
-- Name: idx_user_goals_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_goals_user ON public.user_goals USING btree (user_id);


--
-- Name: idx_user_images_base64_backup_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_images_base64_backup_user ON public.user_images_base64_backup USING btree (user_id);


--
-- Name: idx_user_images_base64_pending; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_images_base64_pending ON public.user_images USING btree (created_at) WHERE (image_url ~~ 'data:%'::text);


--
-- Name: idx_user_images_is_public; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_images_is_public ON public.user_images USING btree (is_public);


--
-- Name: idx_user_images_user_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_images_user_created ON public.user_images USING btree (user_id, created_at DESC);


--
-- Name: idx_user_images_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_images_user_id ON public.user_images USING btree (user_id);


--
-- Name: idx_user_images_workspace; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_images_workspace ON public.user_images USING btree (workspace_id);


--
-- Name: idx_user_roles_user_role; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_roles_user_role ON public.user_roles USING btree (user_id, role);


--
-- Name: idx_user_streaks_current; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_streaks_current ON public.user_streaks USING btree (current_streak DESC);


--
-- Name: idx_user_streaks_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_streaks_user_id ON public.user_streaks USING btree (user_id);


--
-- Name: idx_user_subscriptions_user_status; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_user_subscriptions_user_status ON public.user_subscriptions USING btree (user_id, status) WHERE (status = 'active'::text);


--
-- Name: idx_user_video_plans_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_video_plans_user_id ON public.user_video_plans USING btree (user_id);


--
-- Name: idx_user_videos_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_videos_created_at ON public.user_videos USING btree (created_at DESC);


--
-- Name: idx_user_videos_user_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_videos_user_created ON public.user_videos USING btree (user_id, created_at DESC);


--
-- Name: idx_user_videos_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_videos_user_id ON public.user_videos USING btree (user_id);


--
-- Name: idx_user_xp_level; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_xp_level ON public.user_xp USING btree (current_level DESC);


--
-- Name: idx_user_xp_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_xp_user_id ON public.user_xp USING btree (user_id);


--
-- Name: idx_waitlist_email; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_waitlist_email ON public.waitlist USING btree (email);


--
-- Name: idx_workspace_invites_email; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_workspace_invites_email ON public.workspace_invites USING btree (email);


--
-- Name: idx_workspace_invites_workspace; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_workspace_invites_workspace ON public.workspace_invites USING btree (workspace_id);


--
-- Name: idx_workspace_members_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_workspace_members_user ON public.workspace_members USING btree (user_id);


--
-- Name: idx_workspace_members_workspace; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_workspace_members_workspace ON public.workspace_members USING btree (workspace_id);


--
-- Name: idx_xp_transactions_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_xp_transactions_created_at ON public.xp_transactions USING btree (created_at DESC);


--
-- Name: idx_xp_transactions_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_xp_transactions_user_id ON public.xp_transactions USING btree (user_id);


--
-- Name: knowledge_base_chunks_embedding_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX knowledge_base_chunks_embedding_idx ON public.knowledge_base_chunks USING ivfflat (embedding public.vector_cosine_ops) WITH (lists='100');


--
-- Name: knowledge_base_chunks_kb_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX knowledge_base_chunks_kb_id_idx ON public.knowledge_base_chunks USING btree (kb_id);


--
-- Name: landing_page_projects_custom_domain_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX landing_page_projects_custom_domain_idx ON public.landing_page_projects USING btree (custom_domain) WHERE (custom_domain IS NOT NULL);


--
-- Name: landing_page_projects_slug_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX landing_page_projects_slug_idx ON public.landing_page_projects USING btree (slug) WHERE (slug IS NOT NULL);


--
-- Name: messages_embedding_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX messages_embedding_idx ON public.messages USING hnsw (embedding public.vector_cosine_ops);


--
-- Name: user_images_user_fsaos_ref_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX user_images_user_fsaos_ref_key ON public.user_images USING btree (user_id, fsaos_ref) WHERE (fsaos_ref IS NOT NULL);


--
-- Name: user_images_user_image_url_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX user_images_user_image_url_key ON public.user_images USING btree (user_id, md5(image_url)) WHERE (id <> ALL (ARRAY['41af8f53-d82f-41c0-992d-149730cf7545'::uuid, '1bbab4ea-22d2-46b4-95b0-e02604346873'::uuid]));


--
-- Name: user_videos_user_fsaos_ref_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX user_videos_user_fsaos_ref_key ON public.user_videos USING btree (user_id, fsaos_ref) WHERE (fsaos_ref IS NOT NULL);


--
-- Name: user_videos_user_video_url_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX user_videos_user_video_url_key ON public.user_videos USING btree (user_id, md5(video_url)) WHERE (id <> ALL (ARRAY['72012825-d057-45d0-850c-1260a15f9169'::uuid, 'bfffa552-0227-4709-92c4-779fb15ab7c3'::uuid]));


--
-- Name: workspaces add_owner_as_member_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER add_owner_as_member_trigger AFTER INSERT ON public.workspaces FOR EACH ROW EXECUTE FUNCTION public.add_owner_as_member();


--
-- Name: messages check_duplicate_message; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER check_duplicate_message BEFORE INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION public.prevent_duplicate_messages();


--
-- Name: brand_voice_responses fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.brand_voice_responses FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: brand_voices fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.brand_voices FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: campaign_emails fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.campaign_emails FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: campaigns fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.campaigns FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: chat_memory fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.chat_memory FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: coloring_book_projects fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.coloring_book_projects FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: competitor_email_analysis fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.competitor_email_analysis FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: competitor_emails fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.competitor_emails FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: competitor_funnel_pages fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.competitor_funnel_pages FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: competitor_optin_page_analysis fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.competitor_optin_page_analysis FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: competitors fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.competitors FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: content_calendar_projects fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.content_calendar_projects FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: content_calendars fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.content_calendars FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: conversations fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.conversations FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: custom_categories fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.custom_categories FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: ebook_projects fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.ebook_projects FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: email_comparisons fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.email_comparisons FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: email_projects fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.email_projects FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: email_sequences fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.email_sequences FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: funnel_blueprint_projects fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.funnel_blueprint_projects FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: funnel_blueprint_sections fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.funnel_blueprint_sections FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: gamma_generations fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.gamma_generations FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: image_packs fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.image_packs FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: improvement_tracking fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.improvement_tracking FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: knowledge_base_documents fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.knowledge_base_documents FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: knowledge_bases fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.knowledge_bases FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: landing_page_analysis fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.landing_page_analysis FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: landing_page_projects fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.landing_page_projects FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: lead_magnet_projects fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.lead_magnet_projects FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: messages fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.messages FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: music_tracks fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.music_tracks FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: my_email_analysis fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.my_email_analysis FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: my_emails fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.my_emails FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: newsletter_projects fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.newsletter_projects FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: offer_emails fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.offer_emails FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: offers fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.offers FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: pack_items fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.pack_items FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: persona_projects fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.persona_projects FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: profiles fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: prompts fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.prompts FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: remembered_messages fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.remembered_messages FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: scraper_projects fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.scraper_projects FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: sequence_emails fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.sequence_emails FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: tool_conversations fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.tool_conversations FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: tool_messages fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.tool_messages FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: trained_loras fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.trained_loras FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: user_gamma_plans fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.user_gamma_plans FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: user_goals fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.user_goals FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: user_images fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.user_images FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: user_roles fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.user_roles FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: user_scheduled_posts fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.user_scheduled_posts FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: user_subscriptions fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.user_subscriptions FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: user_video_plans fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.user_video_plans FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: user_videos fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.user_videos FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: vsl_projects fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.vsl_projects FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: youtube_script_projects fsaos_row_signal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER fsaos_row_signal_trg AFTER INSERT OR DELETE OR UPDATE ON public.youtube_script_projects FOR EACH ROW EXECUTE FUNCTION public.fsaos_row_signal();


--
-- Name: gamma_generations gamma_usage_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER gamma_usage_trigger AFTER INSERT ON public.gamma_generations FOR EACH ROW EXECUTE FUNCTION public.update_gamma_usage();


--
-- Name: lead_magnet_projects lead_magnet_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER lead_magnet_updated_at BEFORE UPDATE ON public.lead_magnet_projects FOR EACH ROW EXECUTE FUNCTION public.update_lead_magnet_updated_at();


--
-- Name: invite_codes on_invite_code_created; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER on_invite_code_created AFTER INSERT ON public.invite_codes FOR EACH ROW EXECUTE FUNCTION public.decrement_user_invites();


--
-- Name: profiles on_profile_created; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER on_profile_created AFTER INSERT ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.process_invite_code_on_signup();


--
-- Name: suggestions on_suggestion_completed; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER on_suggestion_completed AFTER UPDATE ON public.suggestions FOR EACH ROW EXECUTE FUNCTION public.notify_suggestion_completed();


--
-- Name: forum_threads on_thread_delete; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER on_thread_delete AFTER DELETE ON public.forum_threads FOR EACH ROW EXECUTE FUNCTION public.update_forum_category_thread_count();


--
-- Name: forum_threads on_thread_insert; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER on_thread_insert AFTER INSERT ON public.forum_threads FOR EACH ROW EXECUTE FUNCTION public.update_forum_category_thread_count();


--
-- Name: forum_threads on_thread_update; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER on_thread_update AFTER UPDATE ON public.forum_threads FOR EACH ROW EXECUTE FUNCTION public.update_forum_category_thread_count();


--
-- Name: user_follows tr_award_xp_follower_gained; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER tr_award_xp_follower_gained AFTER INSERT ON public.user_follows FOR EACH ROW EXECUTE FUNCTION public.award_xp_on_follower_gained();


--
-- Name: post_comments tr_award_xp_post_comment; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER tr_award_xp_post_comment AFTER INSERT ON public.post_comments FOR EACH ROW EXECUTE FUNCTION public.award_xp_on_post_comment();


--
-- Name: community_posts tr_award_xp_post_created; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER tr_award_xp_post_created AFTER INSERT ON public.community_posts FOR EACH ROW EXECUTE FUNCTION public.award_xp_on_post_created();


--
-- Name: prompt_comments tr_award_xp_prompt_comment; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER tr_award_xp_prompt_comment AFTER INSERT ON public.prompt_comments FOR EACH ROW EXECUTE FUNCTION public.award_xp_on_prompt_comment();


--
-- Name: prompts tr_award_xp_prompt_shared; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER tr_award_xp_prompt_shared AFTER INSERT ON public.prompts FOR EACH ROW EXECUTE FUNCTION public.award_xp_on_prompt_shared();


--
-- Name: prompt_ratings tr_award_xp_rating_received; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER tr_award_xp_rating_received AFTER INSERT ON public.prompt_ratings FOR EACH ROW EXECUTE FUNCTION public.award_xp_on_rating_received();


--
-- Name: forum_replies tr_award_xp_reply_created; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER tr_award_xp_reply_created AFTER INSERT ON public.forum_replies FOR EACH ROW EXECUTE FUNCTION public.award_xp_on_reply_created();


--
-- Name: forum_threads tr_award_xp_thread_created; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER tr_award_xp_thread_created AFTER INSERT ON public.forum_threads FOR EACH ROW EXECUTE FUNCTION public.award_xp_on_thread_created();


--
-- Name: user_roles trigger_auto_create_kb_on_role_grant; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trigger_auto_create_kb_on_role_grant AFTER INSERT ON public.user_roles FOR EACH ROW EXECUTE FUNCTION public.auto_create_kb_on_role_grant();


--
-- Name: brand_voice_responses trigger_create_kb_on_brand_voice_complete; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trigger_create_kb_on_brand_voice_complete AFTER INSERT ON public.brand_voice_responses FOR EACH ROW EXECUTE FUNCTION public.create_kb_for_completed_brand_voice();


--
-- Name: suggestion_comments trigger_notify_user_on_admin_comment; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trigger_notify_user_on_admin_comment AFTER INSERT ON public.suggestion_comments FOR EACH ROW EXECUTE FUNCTION public.notify_user_on_admin_comment();


--
-- Name: brand_voices update_brand_voices_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_brand_voices_updated_at BEFORE UPDATE ON public.brand_voices FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: coloring_book_projects update_coloring_book_projects_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_coloring_book_projects_updated_at BEFORE UPDATE ON public.coloring_book_projects FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: competitor_funnel_pages update_competitor_funnel_pages_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_competitor_funnel_pages_updated_at BEFORE UPDATE ON public.competitor_funnel_pages FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: competitors update_competitors_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_competitors_updated_at BEFORE UPDATE ON public.competitors FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: content_calendar_projects update_content_calendar_projects_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_content_calendar_projects_updated_at BEFORE UPDATE ON public.content_calendar_projects FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: content_calendars update_content_calendars_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_content_calendars_updated_at BEFORE UPDATE ON public.content_calendars FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: messages update_conversation_timestamp_on_message; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_conversation_timestamp_on_message AFTER INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION public.update_conversation_timestamp();


--
-- Name: ebook_projects update_ebook_projects_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_ebook_projects_updated_at BEFORE UPDATE ON public.ebook_projects FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: hire_postings update_hire_postings_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_hire_postings_updated_at BEFORE UPDATE ON public.hire_postings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: image_packs update_image_packs_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_image_packs_updated_at BEFORE UPDATE ON public.image_packs FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: knowledge_base_documents update_knowledge_base_documents_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_knowledge_base_documents_updated_at BEFORE UPDATE ON public.knowledge_base_documents FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: knowledge_bases update_knowledge_bases_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_knowledge_bases_updated_at BEFORE UPDATE ON public.knowledge_bases FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: landing_page_domains update_landing_page_domains_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_landing_page_domains_updated_at BEFORE UPDATE ON public.landing_page_domains FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: landing_page_projects update_landing_page_projects_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_landing_page_projects_updated_at BEFORE UPDATE ON public.landing_page_projects FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: morph_styles update_morph_styles_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_morph_styles_updated_at BEFORE UPDATE ON public.morph_styles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: newsletter_projects update_newsletter_projects_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_newsletter_projects_updated_at BEFORE UPDATE ON public.newsletter_projects FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: pending_music_jobs update_pending_music_jobs_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_pending_music_jobs_updated_at BEFORE UPDATE ON public.pending_music_jobs FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: pending_video_jobs update_pending_video_jobs_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_pending_video_jobs_updated_at BEFORE UPDATE ON public.pending_video_jobs FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: prompt_ratings update_prompt_ratings_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_prompt_ratings_trigger AFTER INSERT OR DELETE OR UPDATE ON public.prompt_ratings FOR EACH ROW EXECUTE FUNCTION public.update_prompt_ratings();


--
-- Name: scraper_projects update_scraper_projects_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_scraper_projects_updated_at BEFORE UPDATE ON public.scraper_projects FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: subscription_plans update_subscription_plans_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_subscription_plans_updated_at BEFORE UPDATE ON public.subscription_plans FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: tool_conversations update_tool_conversations_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_tool_conversations_updated_at BEFORE UPDATE ON public.tool_conversations FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: tools update_tools_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_tools_updated_at BEFORE UPDATE ON public.tools FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: user_images update_user_images_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_user_images_updated_at BEFORE UPDATE ON public.user_images FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: user_integrations update_user_integrations_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_user_integrations_updated_at BEFORE UPDATE ON public.user_integrations FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: user_late_profiles update_user_late_profiles_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_user_late_profiles_updated_at BEFORE UPDATE ON public.user_late_profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: user_subscriptions update_user_subscriptions_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_user_subscriptions_updated_at BEFORE UPDATE ON public.user_subscriptions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: vsl_projects update_vsl_projects_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_vsl_projects_updated_at BEFORE UPDATE ON public.vsl_projects FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: workspaces update_workspaces_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_workspaces_updated_at BEFORE UPDATE ON public.workspaces FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: youtube_script_projects update_youtube_script_projects_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_youtube_script_projects_updated_at BEFORE UPDATE ON public.youtube_script_projects FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: activity_feed activity_feed_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.activity_feed
    ADD CONSTRAINT activity_feed_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: brand_voice_responses brand_voice_responses_brand_voice_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.brand_voice_responses
    ADD CONSTRAINT brand_voice_responses_brand_voice_id_fkey FOREIGN KEY (brand_voice_id) REFERENCES public.brand_voices(id) ON DELETE CASCADE;


--
-- Name: brand_voices brand_voices_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.brand_voices
    ADD CONSTRAINT brand_voices_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: campaign_emails campaign_emails_campaign_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaign_emails
    ADD CONSTRAINT campaign_emails_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES public.campaigns(id) ON DELETE CASCADE;


--
-- Name: campaigns campaigns_kb_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaigns
    ADD CONSTRAINT campaigns_kb_id_fkey FOREIGN KEY (kb_id) REFERENCES public.knowledge_bases(id) ON DELETE SET NULL;


--
-- Name: campaigns campaigns_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaigns
    ADD CONSTRAINT campaigns_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: campaigns campaigns_workspace_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaigns
    ADD CONSTRAINT campaigns_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE CASCADE;


--
-- Name: challenge_progress challenge_progress_challenge_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.challenge_progress
    ADD CONSTRAINT challenge_progress_challenge_id_fkey FOREIGN KEY (challenge_id) REFERENCES public.challenges(id) ON DELETE CASCADE;


--
-- Name: challenge_progress challenge_progress_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.challenge_progress
    ADD CONSTRAINT challenge_progress_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: challenges challenges_badge_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.challenges
    ADD CONSTRAINT challenges_badge_id_fkey FOREIGN KEY (badge_id) REFERENCES public.badges(id);


--
-- Name: chat_jobs chat_jobs_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.chat_jobs
    ADD CONSTRAINT chat_jobs_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES public.conversations(id) ON DELETE CASCADE;


--
-- Name: community_libraries community_libraries_pack_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.community_libraries
    ADD CONSTRAINT community_libraries_pack_id_fkey FOREIGN KEY (pack_id) REFERENCES public.image_packs(id) ON DELETE CASCADE;


--
-- Name: community_libraries community_libraries_shared_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.community_libraries
    ADD CONSTRAINT community_libraries_shared_by_fkey FOREIGN KEY (shared_by) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: community_posts community_posts_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.community_posts
    ADD CONSTRAINT community_posts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: competitor_email_analysis competitor_email_analysis_email_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.competitor_email_analysis
    ADD CONSTRAINT competitor_email_analysis_email_id_fkey FOREIGN KEY (email_id) REFERENCES public.competitor_emails(id) ON DELETE CASCADE;


--
-- Name: competitor_emails competitor_emails_competitor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.competitor_emails
    ADD CONSTRAINT competitor_emails_competitor_id_fkey FOREIGN KEY (competitor_id) REFERENCES public.competitors(id) ON DELETE CASCADE;


--
-- Name: competitor_funnel_pages competitor_funnel_pages_competitor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.competitor_funnel_pages
    ADD CONSTRAINT competitor_funnel_pages_competitor_id_fkey FOREIGN KEY (competitor_id) REFERENCES public.competitors(id) ON DELETE CASCADE;


--
-- Name: competitor_optin_page_analysis competitor_optin_page_analysis_competitor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.competitor_optin_page_analysis
    ADD CONSTRAINT competitor_optin_page_analysis_competitor_id_fkey FOREIGN KEY (competitor_id) REFERENCES public.competitors(id) ON DELETE CASCADE;


--
-- Name: competitors competitors_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.competitors
    ADD CONSTRAINT competitors_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: credit_purchases credit_purchases_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.credit_purchases
    ADD CONSTRAINT credit_purchases_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: direct_messages direct_messages_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.direct_messages
    ADD CONSTRAINT direct_messages_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES public.dm_conversations(id) ON DELETE CASCADE;


--
-- Name: direct_messages direct_messages_sender_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.direct_messages
    ADD CONSTRAINT direct_messages_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: dm_conversations dm_conversations_participant_1_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.dm_conversations
    ADD CONSTRAINT dm_conversations_participant_1_fkey FOREIGN KEY (participant_1) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: dm_conversations dm_conversations_participant_2_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.dm_conversations
    ADD CONSTRAINT dm_conversations_participant_2_fkey FOREIGN KEY (participant_2) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: ebook_projects ebook_projects_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ebook_projects
    ADD CONSTRAINT ebook_projects_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: ebook_projects ebook_projects_workspace_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ebook_projects
    ADD CONSTRAINT ebook_projects_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE SET NULL;


--
-- Name: email_comparisons email_comparisons_my_email_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email_comparisons
    ADD CONSTRAINT email_comparisons_my_email_id_fkey FOREIGN KEY (my_email_id) REFERENCES public.my_emails(id) ON DELETE CASCADE;


--
-- Name: email_projects email_projects_brand_voice_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email_projects
    ADD CONSTRAINT email_projects_brand_voice_id_fkey FOREIGN KEY (brand_voice_id) REFERENCES public.brand_voices(id) ON DELETE SET NULL;


--
-- Name: email_projects email_projects_kb_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email_projects
    ADD CONSTRAINT email_projects_kb_id_fkey FOREIGN KEY (kb_id) REFERENCES public.knowledge_bases(id) ON DELETE SET NULL;


--
-- Name: email_projects email_projects_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email_projects
    ADD CONSTRAINT email_projects_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: email_sequences email_sequences_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email_sequences
    ADD CONSTRAINT email_sequences_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: email_sequences email_sequences_workspace_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email_sequences
    ADD CONSTRAINT email_sequences_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE CASCADE;


--
-- Name: chat_memory fk_message; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.chat_memory
    ADD CONSTRAINT fk_message FOREIGN KEY (original_message_id) REFERENCES public.messages(id) ON DELETE CASCADE;


--
-- Name: form_submissions form_submissions_landing_page_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.form_submissions
    ADD CONSTRAINT form_submissions_landing_page_id_fkey FOREIGN KEY (landing_page_id) REFERENCES public.landing_page_projects(id);


--
-- Name: form_submissions form_submissions_lead_magnet_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.form_submissions
    ADD CONSTRAINT form_submissions_lead_magnet_id_fkey FOREIGN KEY (lead_magnet_id) REFERENCES public.lead_magnet_projects(id);


--
-- Name: form_submissions form_submissions_sequence_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.form_submissions
    ADD CONSTRAINT form_submissions_sequence_id_fkey FOREIGN KEY (sequence_id) REFERENCES public.email_sequences(id);


--
-- Name: forum_replies forum_replies_parent_reply_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.forum_replies
    ADD CONSTRAINT forum_replies_parent_reply_id_fkey FOREIGN KEY (parent_reply_id) REFERENCES public.forum_replies(id) ON DELETE CASCADE;


--
-- Name: forum_replies forum_replies_thread_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.forum_replies
    ADD CONSTRAINT forum_replies_thread_id_fkey FOREIGN KEY (thread_id) REFERENCES public.forum_threads(id) ON DELETE CASCADE;


--
-- Name: forum_replies forum_replies_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.forum_replies
    ADD CONSTRAINT forum_replies_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: forum_threads forum_threads_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.forum_threads
    ADD CONSTRAINT forum_threads_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.forum_categories(id) ON DELETE CASCADE;


--
-- Name: forum_threads forum_threads_last_reply_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.forum_threads
    ADD CONSTRAINT forum_threads_last_reply_by_fkey FOREIGN KEY (last_reply_by) REFERENCES auth.users(id);


--
-- Name: forum_threads forum_threads_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.forum_threads
    ADD CONSTRAINT forum_threads_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: forum_votes forum_votes_reply_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.forum_votes
    ADD CONSTRAINT forum_votes_reply_id_fkey FOREIGN KEY (reply_id) REFERENCES public.forum_replies(id) ON DELETE CASCADE;


--
-- Name: forum_votes forum_votes_thread_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.forum_votes
    ADD CONSTRAINT forum_votes_thread_id_fkey FOREIGN KEY (thread_id) REFERENCES public.forum_threads(id) ON DELETE CASCADE;


--
-- Name: forum_votes forum_votes_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.forum_votes
    ADD CONSTRAINT forum_votes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: funnel_blueprint_sections funnel_blueprint_sections_project_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.funnel_blueprint_sections
    ADD CONSTRAINT funnel_blueprint_sections_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.funnel_blueprint_projects(id) ON DELETE CASCADE;


--
-- Name: ghl_sync_logs ghl_sync_logs_calendar_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ghl_sync_logs
    ADD CONSTRAINT ghl_sync_logs_calendar_id_fkey FOREIGN KEY (calendar_id) REFERENCES public.content_calendars(id);


--
-- Name: ghl_sync_logs ghl_sync_logs_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ghl_sync_logs
    ADD CONSTRAINT ghl_sync_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id);


--
-- Name: hire_postings hire_postings_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hire_postings
    ADD CONSTRAINT hire_postings_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: image_packs image_packs_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.image_packs
    ADD CONSTRAINT image_packs_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: image_tags image_tags_image_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.image_tags
    ADD CONSTRAINT image_tags_image_id_fkey FOREIGN KEY (image_id) REFERENCES public.user_images(id) ON DELETE CASCADE;


--
-- Name: improvement_tracking improvement_tracking_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.improvement_tracking
    ADD CONSTRAINT improvement_tracking_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: invite_code_usage invite_code_usage_invite_code_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invite_code_usage
    ADD CONSTRAINT invite_code_usage_invite_code_id_fkey FOREIGN KEY (invite_code_id) REFERENCES public.invite_codes(id) ON DELETE CASCADE;


--
-- Name: invite_code_usage invite_code_usage_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invite_code_usage
    ADD CONSTRAINT invite_code_usage_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: invite_codes invite_codes_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invite_codes
    ADD CONSTRAINT invite_codes_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: invite_codes invite_codes_used_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invite_codes
    ADD CONSTRAINT invite_codes_used_by_fkey FOREIGN KEY (used_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: invite_requests invite_requests_resolved_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invite_requests
    ADD CONSTRAINT invite_requests_resolved_by_fkey FOREIGN KEY (resolved_by) REFERENCES public.profiles(id);


--
-- Name: invite_requests invite_requests_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invite_requests
    ADD CONSTRAINT invite_requests_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: knowledge_base_chunks knowledge_base_chunks_document_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_base_chunks
    ADD CONSTRAINT knowledge_base_chunks_document_id_fkey FOREIGN KEY (document_id) REFERENCES public.knowledge_base_documents(id) ON DELETE CASCADE;


--
-- Name: knowledge_base_chunks knowledge_base_chunks_kb_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_base_chunks
    ADD CONSTRAINT knowledge_base_chunks_kb_id_fkey FOREIGN KEY (kb_id) REFERENCES public.knowledge_bases(id) ON DELETE CASCADE;


--
-- Name: knowledge_base_documents knowledge_base_documents_kb_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_base_documents
    ADD CONSTRAINT knowledge_base_documents_kb_id_fkey FOREIGN KEY (kb_id) REFERENCES public.knowledge_bases(id) ON DELETE CASCADE;


--
-- Name: knowledge_bases knowledge_bases_brand_voice_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_bases
    ADD CONSTRAINT knowledge_bases_brand_voice_id_fkey FOREIGN KEY (brand_voice_id) REFERENCES public.brand_voices(id) ON DELETE SET NULL;


--
-- Name: knowledge_bases knowledge_bases_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_bases
    ADD CONSTRAINT knowledge_bases_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: knowledge_bases knowledge_bases_workspace_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_bases
    ADD CONSTRAINT knowledge_bases_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE CASCADE;


--
-- Name: landing_page_analysis landing_page_analysis_email_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.landing_page_analysis
    ADD CONSTRAINT landing_page_analysis_email_id_fkey FOREIGN KEY (email_id) REFERENCES public.competitor_emails(id) ON DELETE CASCADE;


--
-- Name: landing_page_domains landing_page_domains_landing_page_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.landing_page_domains
    ADD CONSTRAINT landing_page_domains_landing_page_id_fkey FOREIGN KEY (landing_page_id) REFERENCES public.landing_page_projects(id) ON DELETE CASCADE;


--
-- Name: landing_page_domains landing_page_domains_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.landing_page_domains
    ADD CONSTRAINT landing_page_domains_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id);


--
-- Name: landing_page_projects landing_page_projects_email_sequence_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.landing_page_projects
    ADD CONSTRAINT landing_page_projects_email_sequence_id_fkey FOREIGN KEY (email_sequence_id) REFERENCES public.email_sequences(id);


--
-- Name: landing_page_projects landing_page_projects_lead_magnet_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.landing_page_projects
    ADD CONSTRAINT landing_page_projects_lead_magnet_id_fkey FOREIGN KEY (lead_magnet_id) REFERENCES public.lead_magnet_projects(id);


--
-- Name: landing_page_projects landing_page_projects_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.landing_page_projects
    ADD CONSTRAINT landing_page_projects_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: lead_magnet_projects lead_magnet_projects_email_sequence_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lead_magnet_projects
    ADD CONSTRAINT lead_magnet_projects_email_sequence_id_fkey FOREIGN KEY (email_sequence_id) REFERENCES public.email_sequences(id);


--
-- Name: lead_magnet_projects lead_magnet_projects_landing_page_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lead_magnet_projects
    ADD CONSTRAINT lead_magnet_projects_landing_page_id_fkey FOREIGN KEY (landing_page_id) REFERENCES public.landing_page_projects(id);


--
-- Name: lead_magnet_projects lead_magnet_projects_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lead_magnet_projects
    ADD CONSTRAINT lead_magnet_projects_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id);


--
-- Name: lead_magnet_projects lead_magnet_projects_workspace_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lead_magnet_projects
    ADD CONSTRAINT lead_magnet_projects_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id);


--
-- Name: messages messages_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES public.conversations(id) ON DELETE CASCADE;


--
-- Name: morph_styles morph_styles_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.morph_styles
    ADD CONSTRAINT morph_styles_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);


--
-- Name: my_email_analysis my_email_analysis_my_email_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.my_email_analysis
    ADD CONSTRAINT my_email_analysis_my_email_id_fkey FOREIGN KEY (my_email_id) REFERENCES public.my_emails(id) ON DELETE CASCADE;


--
-- Name: my_emails my_emails_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.my_emails
    ADD CONSTRAINT my_emails_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: newsletter_projects newsletter_projects_kb_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.newsletter_projects
    ADD CONSTRAINT newsletter_projects_kb_id_fkey FOREIGN KEY (kb_id) REFERENCES public.knowledge_bases(id) ON DELETE SET NULL;


--
-- Name: offer_emails offer_emails_email_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.offer_emails
    ADD CONSTRAINT offer_emails_email_id_fkey FOREIGN KEY (email_id) REFERENCES public.competitor_emails(id) ON DELETE CASCADE;


--
-- Name: offer_emails offer_emails_offer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.offer_emails
    ADD CONSTRAINT offer_emails_offer_id_fkey FOREIGN KEY (offer_id) REFERENCES public.offers(id) ON DELETE CASCADE;


--
-- Name: offers offers_competitor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.offers
    ADD CONSTRAINT offers_competitor_id_fkey FOREIGN KEY (competitor_id) REFERENCES public.competitors(id) ON DELETE CASCADE;


--
-- Name: pack_items pack_items_image_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pack_items
    ADD CONSTRAINT pack_items_image_id_fkey FOREIGN KEY (image_id) REFERENCES public.user_images(id) ON DELETE CASCADE;


--
-- Name: pack_items pack_items_pack_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pack_items
    ADD CONSTRAINT pack_items_pack_id_fkey FOREIGN KEY (pack_id) REFERENCES public.image_packs(id) ON DELETE CASCADE;


--
-- Name: persona_projects persona_projects_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.persona_projects
    ADD CONSTRAINT persona_projects_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: post_comments post_comments_parent_comment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.post_comments
    ADD CONSTRAINT post_comments_parent_comment_id_fkey FOREIGN KEY (parent_comment_id) REFERENCES public.post_comments(id) ON DELETE CASCADE;


--
-- Name: post_comments post_comments_post_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.post_comments
    ADD CONSTRAINT post_comments_post_id_fkey FOREIGN KEY (post_id) REFERENCES public.community_posts(id) ON DELETE CASCADE;


--
-- Name: post_comments post_comments_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.post_comments
    ADD CONSTRAINT post_comments_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: post_reactions post_reactions_post_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.post_reactions
    ADD CONSTRAINT post_reactions_post_id_fkey FOREIGN KEY (post_id) REFERENCES public.community_posts(id) ON DELETE CASCADE;


--
-- Name: post_reactions post_reactions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.post_reactions
    ADD CONSTRAINT post_reactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: profiles profiles_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE SET NULL DEFERRABLE INITIALLY DEFERRED NOT VALID;


--
-- Name: prompt_comments prompt_comments_parent_comment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prompt_comments
    ADD CONSTRAINT prompt_comments_parent_comment_id_fkey FOREIGN KEY (parent_comment_id) REFERENCES public.prompt_comments(id) ON DELETE CASCADE;


--
-- Name: prompt_comments prompt_comments_prompt_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prompt_comments
    ADD CONSTRAINT prompt_comments_prompt_id_fkey FOREIGN KEY (prompt_id) REFERENCES public.prompts(id) ON DELETE CASCADE;


--
-- Name: prompt_comments prompt_comments_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prompt_comments
    ADD CONSTRAINT prompt_comments_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: prompt_ratings prompt_ratings_prompt_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prompt_ratings
    ADD CONSTRAINT prompt_ratings_prompt_id_fkey FOREIGN KEY (prompt_id) REFERENCES public.prompts(id) ON DELETE CASCADE;


--
-- Name: prompts prompts_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prompts
    ADD CONSTRAINT prompts_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: prompts prompts_workspace_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prompts
    ADD CONSTRAINT prompts_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE SET NULL;


--
-- Name: recommendations_given recommendations_given_competitor_example_email_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recommendations_given
    ADD CONSTRAINT recommendations_given_competitor_example_email_id_fkey FOREIGN KEY (competitor_example_email_id) REFERENCES public.competitor_emails(id);


--
-- Name: recommendations_given recommendations_given_my_email_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recommendations_given
    ADD CONSTRAINT recommendations_given_my_email_id_fkey FOREIGN KEY (my_email_id) REFERENCES public.my_emails(id) ON DELETE CASCADE;


--
-- Name: remembered_messages remembered_messages_message_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.remembered_messages
    ADD CONSTRAINT remembered_messages_message_id_fkey FOREIGN KEY (message_id) REFERENCES public.messages(id) ON DELETE CASCADE;


--
-- Name: sequence_emails sequence_emails_email_project_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sequence_emails
    ADD CONSTRAINT sequence_emails_email_project_id_fkey FOREIGN KEY (email_project_id) REFERENCES public.email_projects(id) ON DELETE SET NULL;


--
-- Name: sequence_emails sequence_emails_sequence_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sequence_emails
    ADD CONSTRAINT sequence_emails_sequence_id_fkey FOREIGN KEY (sequence_id) REFERENCES public.email_sequences(id) ON DELETE CASCADE;


--
-- Name: suggestion_comments suggestion_comments_suggestion_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.suggestion_comments
    ADD CONSTRAINT suggestion_comments_suggestion_id_fkey FOREIGN KEY (suggestion_id) REFERENCES public.suggestions(id) ON DELETE CASCADE;


--
-- Name: suggestion_comments suggestion_comments_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.suggestion_comments
    ADD CONSTRAINT suggestion_comments_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: suggestions suggestions_reviewed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.suggestions
    ADD CONSTRAINT suggestions_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES auth.users(id);


--
-- Name: suggestions suggestions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.suggestions
    ADD CONSTRAINT suggestions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: tool_conversations tool_conversations_tool_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tool_conversations
    ADD CONSTRAINT tool_conversations_tool_id_fkey FOREIGN KEY (tool_id) REFERENCES public.tools(id) ON DELETE CASCADE;


--
-- Name: tool_messages tool_messages_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tool_messages
    ADD CONSTRAINT tool_messages_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES public.tool_conversations(id) ON DELETE CASCADE;


--
-- Name: tools tools_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tools
    ADD CONSTRAINT tools_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);


--
-- Name: top_prompts top_prompts_created_by_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.top_prompts
    ADD CONSTRAINT top_prompts_created_by_admin_id_fkey FOREIGN KEY (created_by_admin_id) REFERENCES public.profiles(id);


--
-- Name: trained_loras trained_loras_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.trained_loras
    ADD CONSTRAINT trained_loras_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: trained_loras trained_loras_workspace_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.trained_loras
    ADD CONSTRAINT trained_loras_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE SET NULL;


--
-- Name: transcriptions transcriptions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transcriptions
    ADD CONSTRAINT transcriptions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: usage_logs usage_logs_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usage_logs
    ADD CONSTRAINT usage_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: user_badges user_badges_badge_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_badges
    ADD CONSTRAINT user_badges_badge_id_fkey FOREIGN KEY (badge_id) REFERENCES public.badges(id) ON DELETE CASCADE;


--
-- Name: user_badges user_badges_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_badges
    ADD CONSTRAINT user_badges_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: user_comparison_settings user_comparison_settings_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_comparison_settings
    ADD CONSTRAINT user_comparison_settings_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: user_connected_accounts user_connected_accounts_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_connected_accounts
    ADD CONSTRAINT user_connected_accounts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: user_follows user_follows_follower_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_follows
    ADD CONSTRAINT user_follows_follower_id_fkey FOREIGN KEY (follower_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: user_follows user_follows_following_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_follows
    ADD CONSTRAINT user_follows_following_id_fkey FOREIGN KEY (following_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: user_goals user_goals_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_goals
    ADD CONSTRAINT user_goals_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: user_images user_images_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_images
    ADD CONSTRAINT user_images_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: user_images user_images_workspace_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_images
    ADD CONSTRAINT user_images_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE SET NULL;


--
-- Name: user_integrations user_integrations_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_integrations
    ADD CONSTRAINT user_integrations_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id);


--
-- Name: user_late_profiles user_late_profiles_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_late_profiles
    ADD CONSTRAINT user_late_profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: user_roles user_roles_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: user_streaks user_streaks_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_streaks
    ADD CONSTRAINT user_streaks_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: user_video_plans user_video_plans_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_video_plans
    ADD CONSTRAINT user_video_plans_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: user_xp user_xp_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_xp
    ADD CONSTRAINT user_xp_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: workspace_invites workspace_invites_invited_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workspace_invites
    ADD CONSTRAINT workspace_invites_invited_by_fkey FOREIGN KEY (invited_by) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: workspace_invites workspace_invites_workspace_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workspace_invites
    ADD CONSTRAINT workspace_invites_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE CASCADE;


--
-- Name: workspace_members workspace_members_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workspace_members
    ADD CONSTRAINT workspace_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: workspace_members workspace_members_workspace_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workspace_members
    ADD CONSTRAINT workspace_members_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE CASCADE;


--
-- Name: workspaces workspaces_owner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workspaces
    ADD CONSTRAINT workspaces_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: xp_transactions xp_transactions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.xp_transactions
    ADD CONSTRAINT xp_transactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: youtube_script_projects youtube_script_projects_brand_voice_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.youtube_script_projects
    ADD CONSTRAINT youtube_script_projects_brand_voice_id_fkey FOREIGN KEY (brand_voice_id) REFERENCES public.brand_voices(id) ON DELETE SET NULL;


--
-- Name: invite_codes Admins and elite members can create elite codes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins and elite members can create elite codes" ON public.invite_codes FOR INSERT WITH CHECK (((auth.uid() = created_by) AND (membership_tier = 'elite'::text) AND (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'elite_member'::public.app_role))));


--
-- Name: suggestion_comments Admins can create comments on any suggestion; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can create comments on any suggestion" ON public.suggestion_comments FOR INSERT WITH CHECK (((EXISTS ( SELECT 1
   FROM public.user_roles
  WHERE ((user_roles.user_id = auth.uid()) AND (user_roles.role = 'admin'::public.app_role)))) AND (auth.uid() = user_id)));


--
-- Name: invite_codes Admins can create invite codes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can create invite codes" ON public.invite_codes FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: subscription_plans Admins can delete plans; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can delete plans" ON public.subscription_plans FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: user_roles Admins can delete roles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can delete roles" ON public.user_roles FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: morph_styles Admins can delete styles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can delete styles" ON public.morph_styles FOR DELETE USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: suggestions Admins can delete suggestions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can delete suggestions" ON public.suggestions FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: tools Admins can delete tools; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can delete tools" ON public.tools FOR DELETE USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: subscription_plans Admins can insert plans; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can insert plans" ON public.subscription_plans FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: user_roles Admins can insert roles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can insert roles" ON public.user_roles FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: morph_styles Admins can insert styles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can insert styles" ON public.morph_styles FOR INSERT WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: tools Admins can insert tools; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can insert tools" ON public.tools FOR INSERT WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: badges Admins can manage badges; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage badges" ON public.badges USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: forum_categories Admins can manage categories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage categories" ON public.forum_categories USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: challenges Admins can manage challenges; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage challenges" ON public.challenges USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: forum_threads Admins can manage threads; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage threads" ON public.forum_threads USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: invite_codes Admins can update invite codes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can update invite codes" ON public.invite_codes FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: invite_requests Admins can update invite requests; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can update invite requests" ON public.invite_requests FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: subscription_plans Admins can update plans; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can update plans" ON public.subscription_plans FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: morph_styles Admins can update styles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can update styles" ON public.morph_styles FOR UPDATE USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: suggestions Admins can update suggestions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can update suggestions" ON public.suggestions FOR UPDATE USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: tools Admins can update tools; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can update tools" ON public.tools FOR UPDATE USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: suggestion_comments Admins can view all comments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can view all comments" ON public.suggestion_comments FOR SELECT USING ((EXISTS ( SELECT 1
   FROM public.user_roles
  WHERE ((user_roles.user_id = auth.uid()) AND (user_roles.role = 'admin'::public.app_role)))));


--
-- Name: invite_codes Admins can view all invite codes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can view all invite codes" ON public.invite_codes FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: invite_requests Admins can view all invite requests; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can view all invite requests" ON public.invite_requests FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: subscription_plans Admins can view all plans; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can view all plans" ON public.subscription_plans FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: profiles Admins can view all profiles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can view all profiles" ON public.profiles FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: user_roles Admins can view all roles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can view all roles" ON public.user_roles FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: morph_styles Admins can view all styles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can view all styles" ON public.morph_styles FOR SELECT USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: suggestions Admins can view all suggestions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can view all suggestions" ON public.suggestions FOR SELECT USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: invite_code_usage Admins can view all usage; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can view all usage" ON public.invite_code_usage FOR SELECT USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: usage_logs Admins can view all usage logs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can view all usage logs" ON public.usage_logs FOR SELECT USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: user_video_plans Admins can view all video plans; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can view all video plans" ON public.user_video_plans FOR SELECT USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: waitlist Admins can view waitlist; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can view waitlist" ON public.waitlist FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: user_images_base64_backup Admins only - delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins only - delete" ON public.user_images_base64_backup FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: user_images_base64_backup Admins only - insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins only - insert" ON public.user_images_base64_backup FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: user_images_base64_backup Admins only - select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins only - select" ON public.user_images_base64_backup FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: user_images_base64_backup Admins only - update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins only - update" ON public.user_images_base64_backup FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: waitlist Anyone can join waitlist; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can join waitlist" ON public.waitlist FOR INSERT TO anon, authenticated WITH CHECK (true);


--
-- Name: forum_categories Anyone can view active categories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view active categories" ON public.forum_categories FOR SELECT USING ((is_active = true));


--
-- Name: subscription_plans Anyone can view active plans; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view active plans" ON public.subscription_plans FOR SELECT USING ((is_active = true));


--
-- Name: user_follows Anyone can view follows; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view follows" ON public.user_follows FOR SELECT USING (true);


--
-- Name: frameworks Anyone can view frameworks; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view frameworks" ON public.frameworks FOR SELECT USING (true);


--
-- Name: badges Anyone can view non-secret badges; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view non-secret badges" ON public.badges FOR SELECT USING ((is_secret = false));


--
-- Name: post_comments Anyone can view post comments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view post comments" ON public.post_comments FOR SELECT USING (true);


--
-- Name: community_posts Anyone can view posts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view posts" ON public.community_posts FOR SELECT USING (true);


--
-- Name: prompt_comments Anyone can view prompt comments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view prompt comments" ON public.prompt_comments FOR SELECT USING (true);


--
-- Name: vsl_projects Anyone can view public VSL projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view public VSL projects" ON public.vsl_projects FOR SELECT USING ((is_public = true));


--
-- Name: vsl_projects Anyone can view public VSLs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view public VSLs" ON public.vsl_projects FOR SELECT USING ((is_public = true));


--
-- Name: ebook_projects Anyone can view public ebooks; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view public ebooks" ON public.ebook_projects FOR SELECT USING ((is_public = true));


--
-- Name: user_images Anyone can view public images; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view public images" ON public.user_images FOR SELECT USING ((is_public = true));


--
-- Name: vsl_projects Anyone can view public shared VSL projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view public shared VSL projects" ON public.vsl_projects FOR SELECT USING ((is_public = true));


--
-- Name: user_videos Anyone can view public videos; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view public videos" ON public.user_videos FOR SELECT USING ((is_public = true));


--
-- Name: prompt_ratings Anyone can view ratings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view ratings" ON public.prompt_ratings FOR SELECT USING (true);


--
-- Name: post_reactions Anyone can view reactions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view reactions" ON public.post_reactions FOR SELECT USING (true);


--
-- Name: forum_replies Anyone can view replies; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view replies" ON public.forum_replies FOR SELECT USING (true);


--
-- Name: coloring_book_projects Anyone can view shared coloring books by slug; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view shared coloring books by slug" ON public.coloring_book_projects FOR SELECT USING (((share_slug IS NOT NULL) AND (is_public = true)));


--
-- Name: ebook_projects Anyone can view shared ebooks by slug; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view shared ebooks by slug" ON public.ebook_projects FOR SELECT USING (((share_slug IS NOT NULL) AND (is_public = true)));


--
-- Name: user_images Anyone can view shared photos by slug; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view shared photos by slug" ON public.user_images FOR SELECT USING (((share_slug IS NOT NULL) AND (is_public = true)));


--
-- Name: prompts Anyone can view shared prompts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view shared prompts" ON public.prompts FOR SELECT USING (((share_slug IS NOT NULL) AND (is_public = true)));


--
-- Name: user_videos Anyone can view shared videos by slug; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view shared videos by slug" ON public.user_videos FOR SELECT USING (((share_slug IS NOT NULL) AND (is_public = true)));


--
-- Name: forum_threads Anyone can view threads; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view threads" ON public.forum_threads FOR SELECT USING (true);


--
-- Name: top_prompts Anyone can view top prompts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view top prompts" ON public.top_prompts FOR SELECT USING (true);


--
-- Name: forum_votes Anyone can view votes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view votes" ON public.forum_votes FOR SELECT USING (true);


--
-- Name: challenges Authenticated can view active challenges; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated can view active challenges" ON public.challenges FOR SELECT TO authenticated USING ((is_active = true));


--
-- Name: morph_styles Authenticated can view active styles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated can view active styles" ON public.morph_styles FOR SELECT TO authenticated USING ((is_active = true));


--
-- Name: activity_feed Authenticated can view public activity; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated can view public activity" ON public.activity_feed FOR SELECT TO authenticated USING ((is_public = true));


--
-- Name: post_comments Authenticated users can create comments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can create comments" ON public.post_comments FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: community_posts Authenticated users can create posts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can create posts" ON public.community_posts FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: prompt_comments Authenticated users can create prompt comments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can create prompt comments" ON public.prompt_comments FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: forum_replies Authenticated users can create replies; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can create replies" ON public.forum_replies FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: forum_threads Authenticated users can create threads; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can create threads" ON public.forum_threads FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: tools Authenticated users can view active tools; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can view active tools" ON public.tools FOR SELECT TO authenticated USING ((is_active = true));


--
-- Name: user_badges Authenticated users can view user badges; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can view user badges" ON public.user_badges FOR SELECT TO authenticated USING (true);


--
-- Name: user_streaks Authenticated users can view user streaks; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can view user streaks" ON public.user_streaks FOR SELECT TO authenticated USING (true);


--
-- Name: user_xp Authenticated users can view user xp; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can view user xp" ON public.user_xp FOR SELECT TO authenticated USING (true);


--
-- Name: community_libraries Beast users can view community libraries; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Beast users can view community libraries" ON public.community_libraries FOR SELECT USING (public.has_role(auth.uid(), 'beast'::public.app_role));


--
-- Name: user_images Beast users can view public images; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Beast users can view public images" ON public.user_images FOR SELECT USING (((is_public = true) AND public.has_role(auth.uid(), 'beast'::public.app_role)));


--
-- Name: image_packs Beast users can view published packs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Beast users can view published packs" ON public.image_packs FOR SELECT USING (((is_published = true) AND public.has_role(auth.uid(), 'beast'::public.app_role)));


--
-- Name: workspaces Beast, Elite, and Admin users can create workspaces; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Beast, Elite, and Admin users can create workspaces" ON public.workspaces FOR INSERT WITH CHECK (((auth.uid() = owner_id) AND (public.has_role(auth.uid(), 'beast'::public.app_role) OR public.has_role(auth.uid(), 'elite_member'::public.app_role) OR public.has_role(auth.uid(), 'admin'::public.app_role))));


--
-- Name: old_users Deny anon access; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Deny anon access" ON public.old_users FOR SELECT TO anon USING (false);


--
-- Name: password_reset_tokens Deny anon access to reset tokens; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Deny anon access to reset tokens" ON public.password_reset_tokens TO anon USING (false) WITH CHECK (false);


--
-- Name: old_users Deny authenticated access; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Deny authenticated access" ON public.old_users FOR SELECT TO authenticated USING (false);


--
-- Name: password_reset_tokens Deny authenticated access to reset tokens; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Deny authenticated access to reset tokens" ON public.password_reset_tokens TO authenticated USING (false) WITH CHECK (false);


--
-- Name: prompts Elite members can view public prompts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Elite members can view public prompts" ON public.prompts FOR SELECT USING (((is_public = true) AND (public.has_role(auth.uid(), 'elite_member'::public.app_role) OR public.has_role(auth.uid(), 'admin'::public.app_role))));


--
-- Name: workspace_invites Invite recipients can update invite status; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Invite recipients can update invite status" ON public.workspace_invites FOR UPDATE USING ((email IN ( SELECT profiles.email
   FROM public.profiles
  WHERE (profiles.id = auth.uid()))));


--
-- Name: workspaces Members can view their workspaces; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Members can view their workspaces" ON public.workspaces FOR SELECT USING ((id IN ( SELECT workspace_members.workspace_id
   FROM public.workspace_members
  WHERE (workspace_members.user_id = auth.uid()))));


--
-- Name: top_prompts Only admins can delete top prompts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Only admins can delete top prompts" ON public.top_prompts FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: top_prompts Only admins can insert top prompts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Only admins can insert top prompts" ON public.top_prompts FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: top_prompts Only admins can update top prompts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Only admins can update top prompts" ON public.top_prompts FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: form_submissions Owners can delete submissions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners can delete submissions" ON public.form_submissions FOR DELETE TO authenticated USING ((landing_page_id IN ( SELECT landing_page_projects.id
   FROM public.landing_page_projects
  WHERE (landing_page_projects.user_id = auth.uid()))));


--
-- Name: workspaces Owners can view their workspaces; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners can view their workspaces" ON public.workspaces FOR SELECT USING ((owner_id = auth.uid()));


--
-- Name: form_submissions Public can submit to published landing pages; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Public can submit to published landing pages" ON public.form_submissions FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM public.landing_page_projects lp
  WHERE ((lp.id = form_submissions.landing_page_id) AND (lp.is_published = true)))));


--
-- Name: pending_video_jobs Service role can manage all pending jobs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Service role can manage all pending jobs" ON public.pending_video_jobs USING (((auth.jwt() ->> 'role'::text) = 'service_role'::text));


--
-- Name: invite_codes Users can create basic codes if they have invites; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create basic codes if they have invites" ON public.invite_codes FOR INSERT WITH CHECK (((auth.uid() = created_by) AND (membership_tier = 'basic'::text) AND (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'elite_member'::public.app_role) OR (EXISTS ( SELECT 1
   FROM public.profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.available_invites > 0)))))));


--
-- Name: suggestion_comments Users can create comments on their suggestions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create comments on their suggestions" ON public.suggestion_comments FOR INSERT WITH CHECK (((EXISTS ( SELECT 1
   FROM public.suggestions
  WHERE ((suggestions.id = suggestion_comments.suggestion_id) AND (suggestions.user_id = auth.uid())))) AND (auth.uid() = user_id)));


--
-- Name: dm_conversations Users can create conversations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create conversations" ON public.dm_conversations FOR INSERT WITH CHECK (((auth.uid() = participant_1) OR (auth.uid() = participant_2)));


--
-- Name: invite_requests Users can create invite requests; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create invite requests" ON public.invite_requests FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: messages Users can create messages in their conversations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create messages in their conversations" ON public.messages FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM public.conversations
  WHERE ((conversations.id = messages.conversation_id) AND (conversations.user_id = auth.uid())))));


--
-- Name: offers Users can create offers for their competitors; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create offers for their competitors" ON public.offers FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM public.competitors
  WHERE ((competitors.id = offers.competitor_id) AND (competitors.user_id = auth.uid())))));


--
-- Name: lead_magnet_projects Users can create own lead magnets; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create own lead magnets" ON public.lead_magnet_projects FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: brand_voice_responses Users can create responses for their brand voices; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create responses for their brand voices" ON public.brand_voice_responses FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM public.brand_voices
  WHERE ((brand_voices.id = brand_voice_responses.brand_voice_id) AND (brand_voices.user_id = auth.uid())))));


--
-- Name: funnel_blueprint_sections Users can create sections for their blueprint projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create sections for their blueprint projects" ON public.funnel_blueprint_sections FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM public.funnel_blueprint_projects
  WHERE ((funnel_blueprint_projects.id = funnel_blueprint_sections.project_id) AND (funnel_blueprint_projects.user_id = auth.uid())))));


--
-- Name: suggestions Users can create suggestions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create suggestions" ON public.suggestions FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: trained_loras Users can create their own LoRAs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create their own LoRAs" ON public.trained_loras FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: vsl_projects Users can create their own VSL projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create their own VSL projects" ON public.vsl_projects FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: funnel_blueprint_projects Users can create their own blueprint projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create their own blueprint projects" ON public.funnel_blueprint_projects FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: brand_voices Users can create their own brand voices; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create their own brand voices" ON public.brand_voices FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: content_calendars Users can create their own calendars; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create their own calendars" ON public.content_calendars FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: custom_categories Users can create their own categories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create their own categories" ON public.custom_categories FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: coloring_book_projects Users can create their own coloring book projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create their own coloring book projects" ON public.coloring_book_projects FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: competitors Users can create their own competitors; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create their own competitors" ON public.competitors FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: conversations Users can create their own conversations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create their own conversations" ON public.conversations FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: ebook_projects Users can create their own ebooks; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create their own ebooks" ON public.ebook_projects FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: email_projects Users can create their own email projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create their own email projects" ON public.email_projects FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: user_goals Users can create their own goals; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create their own goals" ON public.user_goals FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: hire_postings Users can create their own hire postings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create their own hire postings" ON public.hire_postings FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: knowledge_bases Users can create their own knowledge bases; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create their own knowledge bases" ON public.knowledge_bases FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));


--
-- Name: chat_memory Users can create their own memories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create their own memories" ON public.chat_memory FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: newsletter_projects Users can create their own newsletter projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create their own newsletter projects" ON public.newsletter_projects FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: image_packs Users can create their own packs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create their own packs" ON public.image_packs FOR INSERT WITH CHECK (((auth.uid() = user_id) AND public.has_role(auth.uid(), 'beast'::public.app_role)));


--
-- Name: pending_video_jobs Users can create their own pending jobs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create their own pending jobs" ON public.pending_video_jobs FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: remembered_messages Users can create their own remembered messages; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create their own remembered messages" ON public.remembered_messages FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: scraper_projects Users can create their own scraper projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create their own scraper projects" ON public.scraper_projects FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: user_videos Users can create their own videos; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create their own videos" ON public.user_videos FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: youtube_script_projects Users can create their own youtube script projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create their own youtube script projects" ON public.youtube_script_projects FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: knowledge_base_chunks Users can delete chunks from their KBs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete chunks from their KBs" ON public.knowledge_base_chunks FOR DELETE TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.knowledge_bases kb
  WHERE ((kb.id = knowledge_base_chunks.kb_id) AND (kb.user_id = auth.uid())))));


--
-- Name: knowledge_base_documents Users can delete documents from their KBs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete documents from their KBs" ON public.knowledge_base_documents FOR DELETE TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.knowledge_bases kb
  WHERE ((kb.id = knowledge_base_documents.kb_id) AND (kb.user_id = auth.uid())))));


--
-- Name: competitor_emails Users can delete emails from their competitors; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete emails from their competitors" ON public.competitor_emails FOR DELETE USING ((EXISTS ( SELECT 1
   FROM public.competitors
  WHERE ((competitors.id = competitor_emails.competitor_id) AND (competitors.user_id = auth.uid())))));


--
-- Name: competitor_funnel_pages Users can delete funnel pages for their competitors; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete funnel pages for their competitors" ON public.competitor_funnel_pages FOR DELETE USING ((EXISTS ( SELECT 1
   FROM public.competitors
  WHERE ((competitors.id = competitor_funnel_pages.competitor_id) AND (competitors.user_id = auth.uid())))));


--
-- Name: content_calendar_projects Users can delete own calendar projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete own calendar projects" ON public.content_calendar_projects FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: post_comments Users can delete own comments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete own comments" ON public.post_comments FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: user_connected_accounts Users can delete own connected accounts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete own connected accounts" ON public.user_connected_accounts FOR DELETE TO authenticated USING ((auth.uid() = user_id));


--
-- Name: lead_magnet_projects Users can delete own lead magnets; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete own lead magnets" ON public.lead_magnet_projects FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: direct_messages Users can delete own messages; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete own messages" ON public.direct_messages FOR DELETE USING ((auth.uid() = sender_id));


--
-- Name: pending_music_jobs Users can delete own music jobs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete own music jobs" ON public.pending_music_jobs FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: persona_projects Users can delete own persona projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete own persona projects" ON public.persona_projects FOR DELETE TO authenticated USING ((auth.uid() = user_id));


--
-- Name: community_posts Users can delete own posts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete own posts" ON public.community_posts FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: prompt_comments Users can delete own prompt comments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete own prompt comments" ON public.prompt_comments FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: forum_replies Users can delete own replies; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete own replies" ON public.forum_replies FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: user_scheduled_posts Users can delete own scheduled posts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete own scheduled posts" ON public.user_scheduled_posts FOR DELETE TO authenticated USING ((auth.uid() = user_id));


--
-- Name: forum_threads Users can delete own threads; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete own threads" ON public.forum_threads FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: usage_logs Users can delete own usage logs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete own usage logs" ON public.usage_logs FOR DELETE TO authenticated USING ((user_id = auth.uid()));


--
-- Name: brand_voice_responses Users can delete responses for their brand voices; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete responses for their brand voices" ON public.brand_voice_responses FOR DELETE USING ((EXISTS ( SELECT 1
   FROM public.brand_voices
  WHERE ((brand_voices.id = brand_voice_responses.brand_voice_id) AND (brand_voices.user_id = auth.uid())))));


--
-- Name: funnel_blueprint_sections Users can delete sections of their blueprint projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete sections of their blueprint projects" ON public.funnel_blueprint_sections FOR DELETE USING ((EXISTS ( SELECT 1
   FROM public.funnel_blueprint_projects
  WHERE ((funnel_blueprint_projects.id = funnel_blueprint_sections.project_id) AND (funnel_blueprint_projects.user_id = auth.uid())))));


--
-- Name: image_tags Users can delete tags for their images; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete tags for their images" ON public.image_tags FOR DELETE USING ((EXISTS ( SELECT 1
   FROM public.user_images
  WHERE ((user_images.id = image_tags.image_id) AND (user_images.user_id = auth.uid())))));


--
-- Name: trained_loras Users can delete their own LoRAs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own LoRAs" ON public.trained_loras FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: vsl_projects Users can delete their own VSL projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own VSL projects" ON public.vsl_projects FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: funnel_blueprint_projects Users can delete their own blueprint projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own blueprint projects" ON public.funnel_blueprint_projects FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: brand_voices Users can delete their own brand voices; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own brand voices" ON public.brand_voices FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: content_calendars Users can delete their own calendars; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own calendars" ON public.content_calendars FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: custom_categories Users can delete their own categories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own categories" ON public.custom_categories FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: coloring_book_projects Users can delete their own coloring book projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own coloring book projects" ON public.coloring_book_projects FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: competitors Users can delete their own competitors; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own competitors" ON public.competitors FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: conversations Users can delete their own conversations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own conversations" ON public.conversations FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: landing_page_domains Users can delete their own domains; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own domains" ON public.landing_page_domains FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: ebook_projects Users can delete their own ebooks; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own ebooks" ON public.ebook_projects FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: email_projects Users can delete their own email projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own email projects" ON public.email_projects FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: my_emails Users can delete their own emails; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own emails" ON public.my_emails FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: user_goals Users can delete their own goals; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own goals" ON public.user_goals FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: hire_postings Users can delete their own hire postings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own hire postings" ON public.hire_postings FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: user_images Users can delete their own images; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own images" ON public.user_images FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: user_integrations Users can delete their own integrations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own integrations" ON public.user_integrations FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: knowledge_bases Users can delete their own knowledge bases; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own knowledge bases" ON public.knowledge_bases FOR DELETE TO authenticated USING ((auth.uid() = user_id));


--
-- Name: landing_page_projects Users can delete their own landing page projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own landing page projects" ON public.landing_page_projects FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: chat_memory Users can delete their own memories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own memories" ON public.chat_memory FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: music_tracks Users can delete their own music tracks; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own music tracks" ON public.music_tracks FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: newsletter_projects Users can delete their own newsletter projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own newsletter projects" ON public.newsletter_projects FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: image_packs Users can delete their own packs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own packs" ON public.image_packs FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: pending_video_jobs Users can delete their own pending jobs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own pending jobs" ON public.pending_video_jobs FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: prompts Users can delete their own prompts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own prompts" ON public.prompts FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: remembered_messages Users can delete their own remembered messages; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own remembered messages" ON public.remembered_messages FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: scraper_projects Users can delete their own scraper projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own scraper projects" ON public.scraper_projects FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: user_comparison_settings Users can delete their own settings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own settings" ON public.user_comparison_settings FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: user_videos Users can delete their own videos; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own videos" ON public.user_videos FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: youtube_script_projects Users can delete their own youtube script projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own youtube script projects" ON public.youtube_script_projects FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: knowledge_base_chunks Users can insert chunks into their KBs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert chunks into their KBs" ON public.knowledge_base_chunks FOR INSERT TO authenticated WITH CHECK ((EXISTS ( SELECT 1
   FROM public.knowledge_bases kb
  WHERE ((kb.id = knowledge_base_chunks.kb_id) AND (kb.user_id = auth.uid())))));


--
-- Name: knowledge_base_documents Users can insert documents into their KBs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert documents into their KBs" ON public.knowledge_base_documents FOR INSERT TO authenticated WITH CHECK ((EXISTS ( SELECT 1
   FROM public.knowledge_bases kb
  WHERE ((kb.id = knowledge_base_documents.kb_id) AND (kb.user_id = auth.uid())))));


--
-- Name: competitor_funnel_pages Users can insert funnel pages for their competitors; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert funnel pages for their competitors" ON public.competitor_funnel_pages FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM public.competitors
  WHERE ((competitors.id = competitor_funnel_pages.competitor_id) AND (competitors.user_id = auth.uid())))));


--
-- Name: content_calendar_projects Users can insert own calendar projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert own calendar projects" ON public.content_calendar_projects FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: chat_jobs Users can insert own chat jobs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert own chat jobs" ON public.chat_jobs FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: user_connected_accounts Users can insert own connected accounts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert own connected accounts" ON public.user_connected_accounts FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));


--
-- Name: pending_music_jobs Users can insert own music jobs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert own music jobs" ON public.pending_music_jobs FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: persona_projects Users can insert own persona projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert own persona projects" ON public.persona_projects FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));


--
-- Name: challenge_progress Users can insert own progress; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert own progress" ON public.challenge_progress FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: user_scheduled_posts Users can insert own scheduled posts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert own scheduled posts" ON public.user_scheduled_posts FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));


--
-- Name: usage_logs Users can insert own usage logs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert own usage logs" ON public.usage_logs FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));


--
-- Name: image_tags Users can insert tags for their images; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert tags for their images" ON public.image_tags FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM public.user_images
  WHERE ((user_images.id = image_tags.image_id) AND (user_images.user_id = auth.uid())))));


--
-- Name: user_late_profiles Users can insert their own Late profile; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert their own Late profile" ON public.user_late_profiles FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: landing_page_domains Users can insert their own domains; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert their own domains" ON public.landing_page_domains FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: my_emails Users can insert their own emails; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert their own emails" ON public.my_emails FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: gamma_generations Users can insert their own generations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert their own generations" ON public.gamma_generations FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: user_images Users can insert their own images; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert their own images" ON public.user_images FOR INSERT WITH CHECK (((auth.uid() = user_id) AND (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'elite_member'::public.app_role) OR public.has_role(auth.uid(), 'beast'::public.app_role))));


--
-- Name: user_integrations Users can insert their own integrations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert their own integrations" ON public.user_integrations FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: landing_page_projects Users can insert their own landing page projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert their own landing page projects" ON public.landing_page_projects FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: music_tracks Users can insert their own music tracks; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert their own music tracks" ON public.music_tracks FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: user_gamma_plans Users can insert their own plan; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert their own plan" ON public.user_gamma_plans FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: profiles Users can insert their own profile; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert their own profile" ON public.profiles FOR INSERT WITH CHECK ((auth.uid() = id));


--
-- Name: prompts Users can insert their own prompts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert their own prompts" ON public.prompts FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: prompt_ratings Users can insert their own ratings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert their own ratings" ON public.prompt_ratings FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: user_comparison_settings Users can insert their own settings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert their own settings" ON public.user_comparison_settings FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: pack_items Users can manage items in their packs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can manage items in their packs" ON public.pack_items USING ((EXISTS ( SELECT 1
   FROM public.image_packs
  WHERE ((image_packs.id = pack_items.pack_id) AND (image_packs.user_id = auth.uid())))));


--
-- Name: user_follows Users can manage own follows; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can manage own follows" ON public.user_follows USING ((auth.uid() = follower_id)) WITH CHECK ((auth.uid() = follower_id));


--
-- Name: post_reactions Users can manage own reactions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can manage own reactions" ON public.post_reactions USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: tool_conversations Users can manage own tool conversations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can manage own tool conversations" ON public.tool_conversations USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: tool_messages Users can manage own tool messages; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can manage own tool messages" ON public.tool_messages USING ((conversation_id IN ( SELECT tool_conversations.id
   FROM public.tool_conversations
  WHERE (tool_conversations.user_id = auth.uid())))) WITH CHECK ((conversation_id IN ( SELECT tool_conversations.id
   FROM public.tool_conversations
  WHERE (tool_conversations.user_id = auth.uid()))));


--
-- Name: forum_votes Users can manage own votes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can manage own votes" ON public.forum_votes USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: direct_messages Users can send messages; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can send messages" ON public.direct_messages FOR INSERT WITH CHECK ((auth.uid() = sender_id));


--
-- Name: community_libraries Users can share their own packs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can share their own packs" ON public.community_libraries FOR INSERT WITH CHECK (((auth.uid() = shared_by) AND public.has_role(auth.uid(), 'beast'::public.app_role) AND (EXISTS ( SELECT 1
   FROM public.image_packs
  WHERE ((image_packs.id = community_libraries.pack_id) AND (image_packs.user_id = auth.uid()) AND (image_packs.is_published = true))))));


--
-- Name: community_libraries Users can unshare their own packs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can unshare their own packs" ON public.community_libraries FOR DELETE USING ((auth.uid() = shared_by));


--
-- Name: knowledge_base_documents Users can update documents in their KBs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update documents in their KBs" ON public.knowledge_base_documents FOR UPDATE TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.knowledge_bases kb
  WHERE ((kb.id = knowledge_base_documents.kb_id) AND (kb.user_id = auth.uid())))));


--
-- Name: competitor_funnel_pages Users can update funnel pages for their competitors; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update funnel pages for their competitors" ON public.competitor_funnel_pages FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM public.competitors
  WHERE ((competitors.id = competitor_funnel_pages.competitor_id) AND (competitors.user_id = auth.uid())))));


--
-- Name: messages Users can update messages in their conversations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update messages in their conversations" ON public.messages FOR UPDATE TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.conversations
  WHERE ((conversations.id = messages.conversation_id) AND (conversations.user_id = auth.uid()))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM public.conversations
  WHERE ((conversations.id = messages.conversation_id) AND (conversations.user_id = auth.uid())))));


--
-- Name: offers Users can update offers for their competitors; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update offers for their competitors" ON public.offers FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM public.competitors
  WHERE ((competitors.id = offers.competitor_id) AND (competitors.user_id = auth.uid())))));


--
-- Name: content_calendar_projects Users can update own calendar projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update own calendar projects" ON public.content_calendar_projects FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: chat_jobs Users can update own chat jobs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update own chat jobs" ON public.chat_jobs FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: post_comments Users can update own comments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update own comments" ON public.post_comments FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: lead_magnet_projects Users can update own lead magnets; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update own lead magnets" ON public.lead_magnet_projects FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: direct_messages Users can update own messages; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update own messages" ON public.direct_messages FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM public.dm_conversations
  WHERE ((dm_conversations.id = direct_messages.conversation_id) AND ((dm_conversations.participant_1 = auth.uid()) OR (dm_conversations.participant_2 = auth.uid()))))));


--
-- Name: pending_music_jobs Users can update own music jobs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update own music jobs" ON public.pending_music_jobs FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: community_posts Users can update own posts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update own posts" ON public.community_posts FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: challenge_progress Users can update own progress; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update own progress" ON public.challenge_progress FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: prompt_comments Users can update own prompt comments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update own prompt comments" ON public.prompt_comments FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: forum_replies Users can update own replies; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update own replies" ON public.forum_replies FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: forum_threads Users can update own threads; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update own threads" ON public.forum_threads FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: brand_voice_responses Users can update responses for their brand voices; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update responses for their brand voices" ON public.brand_voice_responses FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM public.brand_voices
  WHERE ((brand_voices.id = brand_voice_responses.brand_voice_id) AND (brand_voices.user_id = auth.uid())))));


--
-- Name: funnel_blueprint_sections Users can update sections of their blueprint projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update sections of their blueprint projects" ON public.funnel_blueprint_sections FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM public.funnel_blueprint_projects
  WHERE ((funnel_blueprint_projects.id = funnel_blueprint_sections.project_id) AND (funnel_blueprint_projects.user_id = auth.uid())))));


--
-- Name: user_late_profiles Users can update their own Late profile; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own Late profile" ON public.user_late_profiles FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: trained_loras Users can update their own LoRAs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own LoRAs" ON public.trained_loras FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: vsl_projects Users can update their own VSL projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own VSL projects" ON public.vsl_projects FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: funnel_blueprint_projects Users can update their own blueprint projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own blueprint projects" ON public.funnel_blueprint_projects FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: brand_voices Users can update their own brand voices; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own brand voices" ON public.brand_voices FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: content_calendars Users can update their own calendars; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own calendars" ON public.content_calendars FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: custom_categories Users can update their own categories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own categories" ON public.custom_categories FOR UPDATE USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: coloring_book_projects Users can update their own coloring book projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own coloring book projects" ON public.coloring_book_projects FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: competitors Users can update their own competitors; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own competitors" ON public.competitors FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: conversations Users can update their own conversations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own conversations" ON public.conversations FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: landing_page_domains Users can update their own domains; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own domains" ON public.landing_page_domains FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: ebook_projects Users can update their own ebooks; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own ebooks" ON public.ebook_projects FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: email_projects Users can update their own email projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own email projects" ON public.email_projects FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: my_emails Users can update their own emails; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own emails" ON public.my_emails FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: user_goals Users can update their own goals; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own goals" ON public.user_goals FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: hire_postings Users can update their own hire postings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own hire postings" ON public.hire_postings FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: user_images Users can update their own images; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own images" ON public.user_images FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: user_integrations Users can update their own integrations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own integrations" ON public.user_integrations FOR UPDATE USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: knowledge_bases Users can update their own knowledge bases; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own knowledge bases" ON public.knowledge_bases FOR UPDATE TO authenticated USING ((auth.uid() = user_id));


--
-- Name: landing_page_projects Users can update their own landing page projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own landing page projects" ON public.landing_page_projects FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: newsletter_projects Users can update their own newsletter projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own newsletter projects" ON public.newsletter_projects FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: notifications Users can update their own notifications; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own notifications" ON public.notifications FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: image_packs Users can update their own packs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own packs" ON public.image_packs FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: pending_video_jobs Users can update their own pending jobs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own pending jobs" ON public.pending_video_jobs FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: user_gamma_plans Users can update their own plan; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own plan" ON public.user_gamma_plans FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: profiles Users can update their own profile; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own profile" ON public.profiles FOR UPDATE USING ((auth.uid() = id));


--
-- Name: prompts Users can update their own prompts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own prompts" ON public.prompts FOR UPDATE USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: prompt_ratings Users can update their own ratings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own ratings" ON public.prompt_ratings FOR UPDATE USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: scraper_projects Users can update their own scraper projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own scraper projects" ON public.scraper_projects FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: user_comparison_settings Users can update their own settings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own settings" ON public.user_comparison_settings FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: user_videos Users can update their own videos; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own videos" ON public.user_videos FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: youtube_script_projects Users can update their own youtube script projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own youtube script projects" ON public.youtube_script_projects FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: competitor_email_analysis Users can view analysis from their competitors; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view analysis from their competitors" ON public.competitor_email_analysis FOR SELECT USING ((EXISTS ( SELECT 1
   FROM (public.competitor_emails
     JOIN public.competitors ON ((competitors.id = competitor_emails.competitor_id)))
  WHERE ((competitor_emails.id = competitor_email_analysis.email_id) AND (competitors.user_id = auth.uid())))));


--
-- Name: my_email_analysis Users can view analysis of their own emails; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view analysis of their own emails" ON public.my_email_analysis FOR SELECT USING ((EXISTS ( SELECT 1
   FROM public.my_emails
  WHERE ((my_emails.id = my_email_analysis.my_email_id) AND (my_emails.user_id = auth.uid())))));


--
-- Name: knowledge_base_chunks Users can view chunks from shared workspace KBs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view chunks from shared workspace KBs" ON public.knowledge_base_chunks FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.knowledge_bases kb
  WHERE ((kb.id = knowledge_base_chunks.kb_id) AND (kb.is_shared = true) AND (kb.workspace_id IN ( SELECT workspace_members.workspace_id
           FROM public.workspace_members
          WHERE (workspace_members.user_id = auth.uid())))))));


--
-- Name: knowledge_base_chunks Users can view chunks from their KBs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view chunks from their KBs" ON public.knowledge_base_chunks FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.knowledge_bases kb
  WHERE ((kb.id = knowledge_base_chunks.kb_id) AND (kb.user_id = auth.uid())))));


--
-- Name: suggestion_comments Users can view comments on their suggestions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view comments on their suggestions" ON public.suggestion_comments FOR SELECT USING ((EXISTS ( SELECT 1
   FROM public.suggestions
  WHERE ((suggestions.id = suggestion_comments.suggestion_id) AND (suggestions.user_id = auth.uid())))));


--
-- Name: email_comparisons Users can view comparisons of their own emails; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view comparisons of their own emails" ON public.email_comparisons FOR SELECT USING ((EXISTS ( SELECT 1
   FROM public.my_emails
  WHERE ((my_emails.id = email_comparisons.my_email_id) AND (my_emails.user_id = auth.uid())))));


--
-- Name: knowledge_base_documents Users can view documents from shared workspace KBs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view documents from shared workspace KBs" ON public.knowledge_base_documents FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.knowledge_bases kb
  WHERE ((kb.id = knowledge_base_documents.kb_id) AND (kb.is_shared = true) AND (kb.workspace_id IN ( SELECT workspace_members.workspace_id
           FROM public.workspace_members
          WHERE (workspace_members.user_id = auth.uid())))))));


--
-- Name: knowledge_base_documents Users can view documents from their KBs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view documents from their KBs" ON public.knowledge_base_documents FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.knowledge_bases kb
  WHERE ((kb.id = knowledge_base_documents.kb_id) AND (kb.user_id = auth.uid())))));


--
-- Name: competitor_emails Users can view emails from their competitors; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view emails from their competitors" ON public.competitor_emails FOR SELECT USING ((EXISTS ( SELECT 1
   FROM public.competitors
  WHERE ((competitors.id = competitor_emails.competitor_id) AND (competitors.user_id = auth.uid())))));


--
-- Name: competitor_funnel_pages Users can view funnel pages from their competitors; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view funnel pages from their competitors" ON public.competitor_funnel_pages FOR SELECT USING ((EXISTS ( SELECT 1
   FROM public.competitors
  WHERE ((competitors.id = competitor_funnel_pages.competitor_id) AND (competitors.user_id = auth.uid())))));


--
-- Name: workspace_invites Users can view invites for their workspaces; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view invites for their workspaces" ON public.workspace_invites FOR SELECT USING (((EXISTS ( SELECT 1
   FROM public.workspaces w
  WHERE ((w.id = workspace_invites.workspace_id) AND ((w.owner_id = auth.uid()) OR (EXISTS ( SELECT 1
           FROM public.workspace_members wm
          WHERE ((wm.workspace_id = w.id) AND (wm.user_id = auth.uid())))))))) OR (email IN ( SELECT profiles.email
   FROM public.profiles
  WHERE (profiles.id = auth.uid())))));


--
-- Name: pack_items Users can view items in published packs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view items in published packs" ON public.pack_items FOR SELECT USING (((EXISTS ( SELECT 1
   FROM public.image_packs
  WHERE ((image_packs.id = pack_items.pack_id) AND (image_packs.is_published = true)))) AND public.has_role(auth.uid(), 'beast'::public.app_role)));


--
-- Name: pack_items Users can view items in their packs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view items in their packs" ON public.pack_items FOR SELECT USING ((EXISTS ( SELECT 1
   FROM public.image_packs
  WHERE ((image_packs.id = pack_items.pack_id) AND (image_packs.user_id = auth.uid())))));


--
-- Name: landing_page_analysis Users can view landing page analysis from their competitors; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view landing page analysis from their competitors" ON public.landing_page_analysis FOR SELECT USING ((EXISTS ( SELECT 1
   FROM (public.competitor_emails ce
     JOIN public.competitors c ON ((c.id = ce.competitor_id)))
  WHERE ((ce.id = landing_page_analysis.email_id) AND (c.user_id = auth.uid())))));


--
-- Name: direct_messages Users can view messages in own conversations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view messages in own conversations" ON public.direct_messages FOR SELECT USING ((EXISTS ( SELECT 1
   FROM public.dm_conversations
  WHERE ((dm_conversations.id = direct_messages.conversation_id) AND ((dm_conversations.participant_1 = auth.uid()) OR (dm_conversations.participant_2 = auth.uid()))))));


--
-- Name: messages Users can view messages in their conversations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view messages in their conversations" ON public.messages FOR SELECT USING ((EXISTS ( SELECT 1
   FROM public.conversations
  WHERE ((conversations.id = messages.conversation_id) AND (conversations.user_id = auth.uid())))));


--
-- Name: offer_emails Users can view offer_emails from their competitors; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view offer_emails from their competitors" ON public.offer_emails FOR SELECT USING ((EXISTS ( SELECT 1
   FROM (public.offers o
     JOIN public.competitors c ON ((c.id = o.competitor_id)))
  WHERE ((o.id = offer_emails.offer_id) AND (c.user_id = auth.uid())))));


--
-- Name: offers Users can view offers from their competitors; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view offers from their competitors" ON public.offers FOR SELECT USING ((EXISTS ( SELECT 1
   FROM public.competitors
  WHERE ((competitors.id = offers.competitor_id) AND (competitors.user_id = auth.uid())))));


--
-- Name: user_integrations Users can view only their own integrations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view only their own integrations" ON public.user_integrations FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: profiles Users can view only their own profile; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view only their own profile" ON public.profiles FOR SELECT TO authenticated USING ((auth.uid() = id));


--
-- Name: competitor_optin_page_analysis Users can view optin page analysis from their competitors; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view optin page analysis from their competitors" ON public.competitor_optin_page_analysis FOR SELECT USING ((EXISTS ( SELECT 1
   FROM public.competitors c
  WHERE ((c.id = competitor_optin_page_analysis.competitor_id) AND (c.user_id = auth.uid())))));


--
-- Name: xp_transactions Users can view own XP transactions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own XP transactions" ON public.xp_transactions FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: content_calendar_projects Users can view own calendar projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own calendar projects" ON public.content_calendar_projects FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: chat_jobs Users can view own chat jobs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own chat jobs" ON public.chat_jobs FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: user_connected_accounts Users can view own connected accounts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own connected accounts" ON public.user_connected_accounts FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: dm_conversations Users can view own conversations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own conversations" ON public.dm_conversations FOR SELECT USING (((auth.uid() = participant_1) OR (auth.uid() = participant_2)));


--
-- Name: lead_magnet_projects Users can view own lead magnets; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own lead magnets" ON public.lead_magnet_projects FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: pending_music_jobs Users can view own music jobs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own music jobs" ON public.pending_music_jobs FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: persona_projects Users can view own persona projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own persona projects" ON public.persona_projects FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: activity_feed Users can view own private activity; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own private activity" ON public.activity_feed FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: challenge_progress Users can view own progress; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own progress" ON public.challenge_progress FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: user_scheduled_posts Users can view own scheduled posts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own scheduled posts" ON public.user_scheduled_posts FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: recommendations_given Users can view recommendations for their emails; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view recommendations for their emails" ON public.recommendations_given FOR SELECT USING ((EXISTS ( SELECT 1
   FROM public.my_emails
  WHERE ((my_emails.id = recommendations_given.my_email_id) AND (my_emails.user_id = auth.uid())))));


--
-- Name: brand_voice_responses Users can view responses for their brand voices; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view responses for their brand voices" ON public.brand_voice_responses FOR SELECT USING ((EXISTS ( SELECT 1
   FROM public.brand_voices
  WHERE ((brand_voices.id = brand_voice_responses.brand_voice_id) AND (brand_voices.user_id = auth.uid())))));


--
-- Name: funnel_blueprint_sections Users can view sections of their blueprint projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view sections of their blueprint projects" ON public.funnel_blueprint_sections FOR SELECT USING ((EXISTS ( SELECT 1
   FROM public.funnel_blueprint_projects
  WHERE ((funnel_blueprint_projects.id = funnel_blueprint_sections.project_id) AND (funnel_blueprint_projects.user_id = auth.uid())))));


--
-- Name: knowledge_bases Users can view shared workspace knowledge bases; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view shared workspace knowledge bases" ON public.knowledge_bases FOR SELECT TO authenticated USING (((is_shared = true) AND (workspace_id IN ( SELECT workspace_members.workspace_id
   FROM public.workspace_members
  WHERE (workspace_members.user_id = auth.uid())))));


--
-- Name: form_submissions Users can view submissions for their landing pages; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view submissions for their landing pages" ON public.form_submissions FOR SELECT USING ((landing_page_id IN ( SELECT landing_page_projects.id
   FROM public.landing_page_projects
  WHERE (landing_page_projects.user_id = auth.uid()))));


--
-- Name: image_tags Users can view tags for their images; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view tags for their images" ON public.image_tags FOR SELECT USING ((EXISTS ( SELECT 1
   FROM public.user_images
  WHERE ((user_images.id = image_tags.image_id) AND (user_images.user_id = auth.uid())))));


--
-- Name: ai_job_owners Users can view their own AI job records; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own AI job records" ON public.ai_job_owners FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: user_late_profiles Users can view their own Late profile; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own Late profile" ON public.user_late_profiles FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: trained_loras Users can view their own LoRAs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own LoRAs" ON public.trained_loras FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: vsl_projects Users can view their own VSL projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own VSL projects" ON public.vsl_projects FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: funnel_blueprint_projects Users can view their own blueprint projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own blueprint projects" ON public.funnel_blueprint_projects FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: brand_voices Users can view their own brand voices; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own brand voices" ON public.brand_voices FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: content_calendars Users can view their own calendars; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own calendars" ON public.content_calendars FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: custom_categories Users can view their own categories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own categories" ON public.custom_categories FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: coloring_book_projects Users can view their own coloring book projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own coloring book projects" ON public.coloring_book_projects FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: competitors Users can view their own competitors; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own competitors" ON public.competitors FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: conversations Users can view their own conversations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own conversations" ON public.conversations FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: landing_page_domains Users can view their own domains; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own domains" ON public.landing_page_domains FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: ebook_projects Users can view their own ebooks; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own ebooks" ON public.ebook_projects FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: email_projects Users can view their own email projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own email projects" ON public.email_projects FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: my_emails Users can view their own emails; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own emails" ON public.my_emails FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: gamma_generations Users can view their own generations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own generations" ON public.gamma_generations FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: user_goals Users can view their own goals; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own goals" ON public.user_goals FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: hire_postings Users can view their own hire postings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own hire postings" ON public.hire_postings FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: user_images Users can view their own images; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own images" ON public.user_images FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: invite_codes Users can view their own invite codes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own invite codes" ON public.invite_codes FOR SELECT USING ((auth.uid() = created_by));


--
-- Name: invite_requests Users can view their own invite requests; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own invite requests" ON public.invite_requests FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: knowledge_bases Users can view their own knowledge bases; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own knowledge bases" ON public.knowledge_bases FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: landing_page_projects Users can view their own landing page projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own landing page projects" ON public.landing_page_projects FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: chat_memory Users can view their own memories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own memories" ON public.chat_memory FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: music_tracks Users can view their own music tracks; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own music tracks" ON public.music_tracks FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: newsletter_projects Users can view their own newsletter projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own newsletter projects" ON public.newsletter_projects FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: notifications Users can view their own notifications; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own notifications" ON public.notifications FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: image_packs Users can view their own packs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own packs" ON public.image_packs FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: pending_video_jobs Users can view their own pending jobs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own pending jobs" ON public.pending_video_jobs FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: user_gamma_plans Users can view their own plan; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own plan" ON public.user_gamma_plans FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: prompts Users can view their own prompts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own prompts" ON public.prompts FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: remembered_messages Users can view their own remembered messages; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own remembered messages" ON public.remembered_messages FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: user_roles Users can view their own roles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own roles" ON public.user_roles FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: scraper_projects Users can view their own scraper projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own scraper projects" ON public.scraper_projects FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: user_comparison_settings Users can view their own settings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own settings" ON public.user_comparison_settings FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: user_subscriptions Users can view their own subscriptions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own subscriptions" ON public.user_subscriptions FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: suggestions Users can view their own suggestions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own suggestions" ON public.suggestions FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: ghl_sync_logs Users can view their own sync logs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own sync logs" ON public.ghl_sync_logs FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: improvement_tracking Users can view their own tracking; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own tracking" ON public.improvement_tracking FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: invite_code_usage Users can view their own usage; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own usage" ON public.invite_code_usage FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: usage_logs Users can view their own usage logs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own usage logs" ON public.usage_logs FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: user_video_plans Users can view their own video plan; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own video plan" ON public.user_video_plans FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: user_videos Users can view their own videos; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own videos" ON public.user_videos FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: youtube_script_projects Users can view their own youtube script projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own youtube script projects" ON public.youtube_script_projects FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: credit_purchases Users read own credit purchases; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users read own credit purchases" ON public.credit_purchases FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: badges Users with badge can view secret badges; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users with badge can view secret badges" ON public.badges FOR SELECT USING (((is_secret = true) AND (EXISTS ( SELECT 1
   FROM public.user_badges
  WHERE ((user_badges.badge_id = badges.id) AND (user_badges.user_id = auth.uid()))))));


--
-- Name: workspace_members Workspace owners and admins can add members; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Workspace owners and admins can add members" ON public.workspace_members FOR INSERT WITH CHECK (((EXISTS ( SELECT 1
   FROM public.workspaces
  WHERE ((workspaces.id = workspace_members.workspace_id) AND (workspaces.owner_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM public.workspace_members wm
  WHERE ((wm.workspace_id = workspace_members.workspace_id) AND (wm.user_id = auth.uid()) AND (wm.role = ANY (ARRAY['owner'::text, 'admin'::text])))))));


--
-- Name: workspace_invites Workspace owners and admins can create invites; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Workspace owners and admins can create invites" ON public.workspace_invites FOR INSERT WITH CHECK (((auth.uid() = invited_by) AND (EXISTS ( SELECT 1
   FROM public.workspaces w
  WHERE ((w.id = workspace_invites.workspace_id) AND ((w.owner_id = auth.uid()) OR (EXISTS ( SELECT 1
           FROM public.workspace_members wm
          WHERE ((wm.workspace_id = w.id) AND (wm.user_id = auth.uid()) AND (wm.role = ANY (ARRAY['owner'::text, 'admin'::text])))))))))));


--
-- Name: workspace_members Workspace owners and admins can remove members; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Workspace owners and admins can remove members" ON public.workspace_members FOR DELETE USING (((EXISTS ( SELECT 1
   FROM public.workspaces
  WHERE ((workspaces.id = workspace_members.workspace_id) AND (workspaces.owner_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM public.workspace_members wm
  WHERE ((wm.workspace_id = workspace_members.workspace_id) AND (wm.user_id = auth.uid()) AND (wm.role = ANY (ARRAY['owner'::text, 'admin'::text])))))));


--
-- Name: workspace_members Workspace owners and admins can update member roles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Workspace owners and admins can update member roles" ON public.workspace_members FOR UPDATE USING (((EXISTS ( SELECT 1
   FROM public.workspaces
  WHERE ((workspaces.id = workspace_members.workspace_id) AND (workspaces.owner_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM public.workspace_members wm
  WHERE ((wm.workspace_id = workspace_members.workspace_id) AND (wm.user_id = auth.uid()) AND (wm.role = ANY (ARRAY['owner'::text, 'admin'::text])))))));


--
-- Name: workspaces Workspace owners can delete their workspaces; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Workspace owners can delete their workspaces" ON public.workspaces FOR DELETE USING ((auth.uid() = owner_id));


--
-- Name: workspaces Workspace owners can update their workspaces; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Workspace owners can update their workspaces" ON public.workspaces FOR UPDATE USING ((auth.uid() = owner_id));


--
-- Name: activity_feed; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.activity_feed ENABLE ROW LEVEL SECURITY;

--
-- Name: auth_users_audit admins read auth users audit; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "admins read auth users audit" ON public.auth_users_audit FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: fsaos_backfill_run admins read backfill runs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "admins read backfill runs" ON public.fsaos_backfill_run FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: fsaos_dedupe_backup_20260805 admins read dedupe backup; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "admins read dedupe backup" ON public.fsaos_dedupe_backup_20260805 FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: ai_job_owners; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ai_job_owners ENABLE ROW LEVEL SECURITY;

--
-- Name: auth_users_audit; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.auth_users_audit ENABLE ROW LEVEL SECURITY;

--
-- Name: badges; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.badges ENABLE ROW LEVEL SECURITY;

--
-- Name: brand_voice_responses; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.brand_voice_responses ENABLE ROW LEVEL SECURITY;

--
-- Name: brand_voices; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.brand_voices ENABLE ROW LEVEL SECURITY;

--
-- Name: campaign_emails; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.campaign_emails ENABLE ROW LEVEL SECURITY;

--
-- Name: campaigns; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;

--
-- Name: challenge_progress; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.challenge_progress ENABLE ROW LEVEL SECURITY;

--
-- Name: challenges; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.challenges ENABLE ROW LEVEL SECURITY;

--
-- Name: chat_jobs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.chat_jobs ENABLE ROW LEVEL SECURITY;

--
-- Name: chat_memory; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.chat_memory ENABLE ROW LEVEL SECURITY;

--
-- Name: coloring_book_projects; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.coloring_book_projects ENABLE ROW LEVEL SECURITY;

--
-- Name: community_libraries; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.community_libraries ENABLE ROW LEVEL SECURITY;

--
-- Name: community_posts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.community_posts ENABLE ROW LEVEL SECURITY;

--
-- Name: competitor_email_analysis; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.competitor_email_analysis ENABLE ROW LEVEL SECURITY;

--
-- Name: competitor_emails; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.competitor_emails ENABLE ROW LEVEL SECURITY;

--
-- Name: competitor_funnel_pages; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.competitor_funnel_pages ENABLE ROW LEVEL SECURITY;

--
-- Name: competitor_optin_page_analysis; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.competitor_optin_page_analysis ENABLE ROW LEVEL SECURITY;

--
-- Name: competitors; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.competitors ENABLE ROW LEVEL SECURITY;

--
-- Name: content_calendar_projects; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.content_calendar_projects ENABLE ROW LEVEL SECURITY;

--
-- Name: content_calendars; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.content_calendars ENABLE ROW LEVEL SECURITY;

--
-- Name: conversations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;

--
-- Name: credit_purchases; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.credit_purchases ENABLE ROW LEVEL SECURITY;

--
-- Name: custom_categories; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.custom_categories ENABLE ROW LEVEL SECURITY;

--
-- Name: direct_messages; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.direct_messages ENABLE ROW LEVEL SECURITY;

--
-- Name: dm_conversations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.dm_conversations ENABLE ROW LEVEL SECURITY;

--
-- Name: ebook_projects; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ebook_projects ENABLE ROW LEVEL SECURITY;

--
-- Name: email_comparisons; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.email_comparisons ENABLE ROW LEVEL SECURITY;

--
-- Name: email_projects; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.email_projects ENABLE ROW LEVEL SECURITY;

--
-- Name: email_sequences; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.email_sequences ENABLE ROW LEVEL SECURITY;

--
-- Name: form_submissions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.form_submissions ENABLE ROW LEVEL SECURITY;

--
-- Name: forum_categories; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.forum_categories ENABLE ROW LEVEL SECURITY;

--
-- Name: forum_replies; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.forum_replies ENABLE ROW LEVEL SECURITY;

--
-- Name: forum_threads; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.forum_threads ENABLE ROW LEVEL SECURITY;

--
-- Name: forum_votes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.forum_votes ENABLE ROW LEVEL SECURITY;

--
-- Name: frameworks; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.frameworks ENABLE ROW LEVEL SECURITY;

--
-- Name: fsaos_assertion_jti; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.fsaos_assertion_jti ENABLE ROW LEVEL SECURITY;

--
-- Name: fsaos_backfill_run; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.fsaos_backfill_run ENABLE ROW LEVEL SECURITY;

--
-- Name: fsaos_dedupe_backup_20260805; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.fsaos_dedupe_backup_20260805 ENABLE ROW LEVEL SECURITY;

--
-- Name: fsaos_ingest_config; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.fsaos_ingest_config ENABLE ROW LEVEL SECURITY;

--
-- Name: fsaos_ingest_dlq; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.fsaos_ingest_dlq ENABLE ROW LEVEL SECURITY;

--
-- Name: fsaos_url_map; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.fsaos_url_map ENABLE ROW LEVEL SECURITY;

--
-- Name: fsaos_url_map fsaos_url_map readable by authenticated; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "fsaos_url_map readable by authenticated" ON public.fsaos_url_map FOR SELECT TO authenticated USING (true);


--
-- Name: funnel_blueprint_projects; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.funnel_blueprint_projects ENABLE ROW LEVEL SECURITY;

--
-- Name: funnel_blueprint_sections; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.funnel_blueprint_sections ENABLE ROW LEVEL SECURITY;

--
-- Name: gamma_generations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.gamma_generations ENABLE ROW LEVEL SECURITY;

--
-- Name: ghl_sync_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ghl_sync_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: hire_postings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.hire_postings ENABLE ROW LEVEL SECURITY;

--
-- Name: image_packs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.image_packs ENABLE ROW LEVEL SECURITY;

--
-- Name: image_tags; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.image_tags ENABLE ROW LEVEL SECURITY;

--
-- Name: improvement_tracking; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.improvement_tracking ENABLE ROW LEVEL SECURITY;

--
-- Name: invite_code_usage; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.invite_code_usage ENABLE ROW LEVEL SECURITY;

--
-- Name: invite_codes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.invite_codes ENABLE ROW LEVEL SECURITY;

--
-- Name: invite_requests; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.invite_requests ENABLE ROW LEVEL SECURITY;

--
-- Name: knowledge_base_chunks; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.knowledge_base_chunks ENABLE ROW LEVEL SECURITY;

--
-- Name: knowledge_base_documents; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.knowledge_base_documents ENABLE ROW LEVEL SECURITY;

--
-- Name: knowledge_bases; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.knowledge_bases ENABLE ROW LEVEL SECURITY;

--
-- Name: landing_page_analysis; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.landing_page_analysis ENABLE ROW LEVEL SECURITY;

--
-- Name: landing_page_domains; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.landing_page_domains ENABLE ROW LEVEL SECURITY;

--
-- Name: landing_page_projects; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.landing_page_projects ENABLE ROW LEVEL SECURITY;

--
-- Name: lead_magnet_projects; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.lead_magnet_projects ENABLE ROW LEVEL SECURITY;

--
-- Name: messages; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

--
-- Name: morph_styles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.morph_styles ENABLE ROW LEVEL SECURITY;

--
-- Name: music_tracks; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.music_tracks ENABLE ROW LEVEL SECURITY;

--
-- Name: my_email_analysis; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.my_email_analysis ENABLE ROW LEVEL SECURITY;

--
-- Name: my_emails; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.my_emails ENABLE ROW LEVEL SECURITY;

--
-- Name: newsletter_projects; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.newsletter_projects ENABLE ROW LEVEL SECURITY;

--
-- Name: notifications; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

--
-- Name: offer_emails; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.offer_emails ENABLE ROW LEVEL SECURITY;

--
-- Name: offers; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.offers ENABLE ROW LEVEL SECURITY;

--
-- Name: old_users; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.old_users ENABLE ROW LEVEL SECURITY;

--
-- Name: user_images owners can read their images; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "owners can read their images" ON public.user_images FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: user_videos owners can read their videos; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "owners can read their videos" ON public.user_videos FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: pack_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pack_items ENABLE ROW LEVEL SECURITY;

--
-- Name: password_reset_tokens; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.password_reset_tokens ENABLE ROW LEVEL SECURITY;

--
-- Name: pending_music_jobs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pending_music_jobs ENABLE ROW LEVEL SECURITY;

--
-- Name: pending_video_jobs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pending_video_jobs ENABLE ROW LEVEL SECURITY;

--
-- Name: persona_projects; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.persona_projects ENABLE ROW LEVEL SECURITY;

--
-- Name: post_comments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.post_comments ENABLE ROW LEVEL SECURITY;

--
-- Name: post_reactions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.post_reactions ENABLE ROW LEVEL SECURITY;

--
-- Name: profiles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

--
-- Name: prompt_comments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.prompt_comments ENABLE ROW LEVEL SECURITY;

--
-- Name: prompt_ratings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.prompt_ratings ENABLE ROW LEVEL SECURITY;

--
-- Name: prompts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.prompts ENABLE ROW LEVEL SECURITY;

--
-- Name: recommendations_given; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.recommendations_given ENABLE ROW LEVEL SECURITY;

--
-- Name: remembered_messages; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.remembered_messages ENABLE ROW LEVEL SECURITY;

--
-- Name: scraper_projects; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.scraper_projects ENABLE ROW LEVEL SECURITY;

--
-- Name: sequence_emails; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.sequence_emails ENABLE ROW LEVEL SECURITY;

--
-- Name: subscription_plans; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;

--
-- Name: suggestion_comments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.suggestion_comments ENABLE ROW LEVEL SECURITY;

--
-- Name: suggestions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.suggestions ENABLE ROW LEVEL SECURITY;

--
-- Name: tool_conversations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.tool_conversations ENABLE ROW LEVEL SECURITY;

--
-- Name: tool_messages; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.tool_messages ENABLE ROW LEVEL SECURITY;

--
-- Name: tools; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.tools ENABLE ROW LEVEL SECURITY;

--
-- Name: top_prompts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.top_prompts ENABLE ROW LEVEL SECURITY;

--
-- Name: trained_loras; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.trained_loras ENABLE ROW LEVEL SECURITY;

--
-- Name: transcriptions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.transcriptions ENABLE ROW LEVEL SECURITY;

--
-- Name: transcriptions transcriptions_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY transcriptions_own ON public.transcriptions USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: usage_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.usage_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: user_badges; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_badges ENABLE ROW LEVEL SECURITY;

--
-- Name: user_comparison_settings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_comparison_settings ENABLE ROW LEVEL SECURITY;

--
-- Name: user_connected_accounts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_connected_accounts ENABLE ROW LEVEL SECURITY;

--
-- Name: user_follows; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_follows ENABLE ROW LEVEL SECURITY;

--
-- Name: user_gamma_plans; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_gamma_plans ENABLE ROW LEVEL SECURITY;

--
-- Name: user_goals; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_goals ENABLE ROW LEVEL SECURITY;

--
-- Name: user_images; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_images ENABLE ROW LEVEL SECURITY;

--
-- Name: user_images_base64_backup; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_images_base64_backup ENABLE ROW LEVEL SECURITY;

--
-- Name: user_integrations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_integrations ENABLE ROW LEVEL SECURITY;

--
-- Name: user_late_profiles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_late_profiles ENABLE ROW LEVEL SECURITY;

--
-- Name: user_roles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

--
-- Name: user_scheduled_posts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_scheduled_posts ENABLE ROW LEVEL SECURITY;

--
-- Name: user_streaks; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_streaks ENABLE ROW LEVEL SECURITY;

--
-- Name: user_subscriptions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_subscriptions ENABLE ROW LEVEL SECURITY;

--
-- Name: user_video_plans; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_video_plans ENABLE ROW LEVEL SECURITY;

--
-- Name: user_videos; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_videos ENABLE ROW LEVEL SECURITY;

--
-- Name: user_xp; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_xp ENABLE ROW LEVEL SECURITY;

--
-- Name: vsl_projects; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.vsl_projects ENABLE ROW LEVEL SECURITY;

--
-- Name: waitlist; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.waitlist ENABLE ROW LEVEL SECURITY;

--
-- Name: workspace_invites; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.workspace_invites ENABLE ROW LEVEL SECURITY;

--
-- Name: workspace_members; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;

--
-- Name: workspace_members workspace_members_select_admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY workspace_members_select_admin ON public.workspace_members FOR SELECT USING (public.is_workspace_admin(auth.uid(), workspace_id));


--
-- Name: workspace_members workspace_members_select_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY workspace_members_select_own ON public.workspace_members FOR SELECT USING ((user_id = auth.uid()));


--
-- Name: workspaces; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;

--
-- Name: xp_transactions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.xp_transactions ENABLE ROW LEVEL SECURITY;

--
-- Name: youtube_script_projects; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.youtube_script_projects ENABLE ROW LEVEL SECURITY;

--
-- Name: FUNCTION admin_export_active_users(p_days integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_export_active_users(p_days integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_export_active_users(p_days integer) TO service_role;


--
-- Name: FUNCTION admin_provider_spend(p_days integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_provider_spend(p_days integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_provider_spend(p_days integer) TO authenticated;
GRANT ALL ON FUNCTION public.admin_provider_spend(p_days integer) TO service_role;


--
-- Name: FUNCTION change_user_tier(target_user_id uuid, new_tier text); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.change_user_tier(target_user_id uuid, new_tier text) TO authenticated;


--
-- Name: FUNCTION consume_video_credit(p_user_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.consume_video_credit(p_user_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.consume_video_credit(p_user_id uuid) TO service_role;


--
-- Name: FUNCTION fsaos_build_url(p_table text, p_rec jsonb); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.fsaos_build_url(p_table text, p_rec jsonb) TO authenticated;
GRANT ALL ON FUNCTION public.fsaos_build_url(p_table text, p_rec jsonb) TO service_role;


--
-- Name: FUNCTION fsaos_dlq_replay_one_user(p_uid uuid, p_limit integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.fsaos_dlq_replay_one_user(p_uid uuid, p_limit integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.fsaos_dlq_replay_one_user(p_uid uuid, p_limit integer) TO service_role;


--
-- Name: FUNCTION fsaos_dlq_replay_scoped(p_uids uuid[], p_limit integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.fsaos_dlq_replay_scoped(p_uids uuid[], p_limit integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.fsaos_dlq_replay_scoped(p_uids uuid[], p_limit integer) TO service_role;


--
-- Name: FUNCTION fsaos_dlq_resolve_uid(p_payload jsonb); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.fsaos_dlq_resolve_uid(p_payload jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION public.fsaos_dlq_resolve_uid(p_payload jsonb) TO service_role;


--
-- Name: FUNCTION fsaos_emit_lifecycle_unqualified(p_uid uuid); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.fsaos_emit_lifecycle_unqualified(p_uid uuid) TO service_role;


--
-- Name: FUNCTION fsaos_enqueue_auth_user(p_uid uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.fsaos_enqueue_auth_user(p_uid uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.fsaos_enqueue_auth_user(p_uid uuid) TO service_role;


--
-- Name: FUNCTION fsaos_purge_pending(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.fsaos_purge_pending() FROM PUBLIC;
GRANT ALL ON FUNCTION public.fsaos_purge_pending() TO service_role;


--
-- Name: FUNCTION fsaos_queue_depth(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.fsaos_queue_depth() TO service_role;
GRANT ALL ON FUNCTION public.fsaos_queue_depth() TO authenticated;


--
-- Name: FUNCTION fsaos_queue_metrics(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.fsaos_queue_metrics() FROM PUBLIC;
GRANT ALL ON FUNCTION public.fsaos_queue_metrics() TO authenticated;
GRANT ALL ON FUNCTION public.fsaos_queue_metrics() TO service_role;


--
-- Name: FUNCTION get_affiliate_link_by_user_id(_user_id uuid); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.get_affiliate_link_by_user_id(_user_id uuid) TO anon;
GRANT ALL ON FUNCTION public.get_affiliate_link_by_user_id(_user_id uuid) TO authenticated;


--
-- Name: FUNCTION get_my_video_credits(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.get_my_video_credits() TO authenticated;
GRANT ALL ON FUNCTION public.get_my_video_credits() TO service_role;


--
-- Name: FUNCTION grant_video_credits(p_user_id uuid, p_credits integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.grant_video_credits(p_user_id uuid, p_credits integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.grant_video_credits(p_user_id uuid, p_credits integer) TO service_role;


--
-- Name: FUNCTION increment_challenge_progress(p_challenge_id uuid); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.increment_challenge_progress(p_challenge_id uuid) TO authenticated;


--
-- Name: FUNCTION infer_provider(p_model text); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.infer_provider(p_model text) TO authenticated;
GRANT ALL ON FUNCTION public.infer_provider(p_model text) TO service_role;


--
-- Name: FUNCTION match_conversation_messages(query_embedding public.vector, conversation_id_param uuid, exclude_message_ids uuid[], match_count integer, min_similarity double precision); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.match_conversation_messages(query_embedding public.vector, conversation_id_param uuid, exclude_message_ids uuid[], match_count integer, min_similarity double precision) TO authenticated;
GRANT ALL ON FUNCTION public.match_conversation_messages(query_embedding public.vector, conversation_id_param uuid, exclude_message_ids uuid[], match_count integer, min_similarity double precision) TO service_role;


--
-- Name: FUNCTION prune_fsaos_assertion_jti(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.prune_fsaos_assertion_jti() FROM PUBLIC;


--
-- Name: FUNCTION record_credit_purchase_and_grant(p_session_id text, p_user_id uuid, p_credits integer, p_amount integer, p_currency text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.record_credit_purchase_and_grant(p_session_id text, p_user_id uuid, p_credits integer, p_amount integer, p_currency text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.record_credit_purchase_and_grant(p_session_id text, p_user_id uuid, p_credits integer, p_amount integer, p_currency text) TO service_role;


--
-- Name: TABLE ai_job_owners; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.ai_job_owners TO authenticated;
GRANT ALL ON TABLE public.ai_job_owners TO service_role;


--
-- Name: TABLE auth_users_audit; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.auth_users_audit TO authenticated;
GRANT ALL ON TABLE public.auth_users_audit TO service_role;


--
-- Name: SEQUENCE auth_users_audit_id_seq; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,USAGE ON SEQUENCE public.auth_users_audit_id_seq TO service_role;


--
-- Name: TABLE fsaos_backfill_run; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.fsaos_backfill_run TO authenticated;
GRANT ALL ON TABLE public.fsaos_backfill_run TO service_role;


--
-- Name: TABLE fsaos_dedupe_backup_20260805; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.fsaos_dedupe_backup_20260805 TO service_role;


--
-- Name: TABLE fsaos_url_map; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.fsaos_url_map TO authenticated;
GRANT ALL ON TABLE public.fsaos_url_map TO service_role;


--
-- Name: TABLE messages; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE ON TABLE public.messages TO authenticated;


--
-- Name: TABLE prompts; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.prompts TO anon;


--
-- Name: TABLE subscription_plans; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.subscription_plans TO anon;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.subscription_plans TO authenticated;
GRANT ALL ON TABLE public.subscription_plans TO service_role;


--
-- Name: TABLE user_images; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.user_images TO anon;


--
-- Name: TABLE user_videos; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.user_videos TO anon;


--
-- PostgreSQL database dump complete
--

