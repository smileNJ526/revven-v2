
-- =====================================================
-- REVVEN COMMUNITY KINGDOM - Complete Database Schema
-- =====================================================

-- =====================================================
-- GAMIFICATION TABLES
-- =====================================================

-- User XP and Level tracking
CREATE TABLE public.user_xp (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  current_xp INTEGER NOT NULL DEFAULT 0,
  current_level INTEGER NOT NULL DEFAULT 1,
  total_xp_earned INTEGER NOT NULL DEFAULT 0,
  rank_name TEXT NOT NULL DEFAULT 'Novice',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- XP Transaction Log
CREATE TABLE public.xp_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL,
  source_type TEXT NOT NULL, -- 'prompt_share', 'rating_received', 'daily_login', 'streak_bonus', 'challenge', 'badge', 'comment', 'follow', 'post', etc.
  source_id UUID, -- Optional reference to the source entity
  multiplier DECIMAL(3,2) NOT NULL DEFAULT 1.0,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- User Streaks
CREATE TABLE public.user_streaks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  current_streak INTEGER NOT NULL DEFAULT 0,
  longest_streak INTEGER NOT NULL DEFAULT 0,
  last_active_date DATE,
  streak_freezes_remaining INTEGER NOT NULL DEFAULT 1,
  streak_freezes_used_this_month INTEGER NOT NULL DEFAULT 0,
  last_freeze_reset DATE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Badge Definitions
CREATE TABLE public.badges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL,
  icon TEXT NOT NULL, -- emoji or icon name
  category TEXT NOT NULL, -- 'creator', 'quality', 'social', 'competition', 'challenge', 'secret', 'streak'
  xp_reward INTEGER NOT NULL DEFAULT 0,
  rarity TEXT NOT NULL DEFAULT 'common', -- 'common', 'uncommon', 'rare', 'epic', 'legendary'
  requirement_type TEXT NOT NULL, -- 'prompts_shared', 'ratings_received', 'streak_days', 'followers', 'copies_received', etc.
  requirement_value INTEGER NOT NULL DEFAULT 1,
  is_secret BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- User Earned Badges
CREATE TABLE public.user_badges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  badge_id UUID NOT NULL REFERENCES public.badges(id) ON DELETE CASCADE,
  earned_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  notified BOOLEAN NOT NULL DEFAULT false,
  UNIQUE(user_id, badge_id)
);

-- Activity Feed
CREATE TABLE public.activity_feed (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL, -- 'level_up', 'badge_earned', 'prompt_shared', 'prompt_copied', 'streak_milestone', 'challenge_completed', 'post_created', 'thread_created'
  event_data JSONB NOT NULL DEFAULT '{}',
  is_public BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Challenges
CREATE TABLE public.challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  challenge_type TEXT NOT NULL, -- 'weekly', 'monthly', 'seasonal'
  target_type TEXT NOT NULL, -- 'prompts_shared', 'xp_earned', 'ratings_given', 'posts_created', etc.
  target_value INTEGER NOT NULL,
  xp_reward INTEGER NOT NULL,
  badge_id UUID REFERENCES public.badges(id),
  starts_at TIMESTAMP WITH TIME ZONE NOT NULL,
  ends_at TIMESTAMP WITH TIME ZONE NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Challenge Progress
CREATE TABLE public.challenge_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  challenge_id UUID NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
  current_value INTEGER NOT NULL DEFAULT 0,
  completed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, challenge_id)
);

-- =====================================================
-- FORUM TABLES
-- =====================================================

-- Forum Categories
CREATE TABLE public.forum_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  icon TEXT NOT NULL DEFAULT '💬',
  display_order INTEGER NOT NULL DEFAULT 0,
  thread_count INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Forum Threads
CREATE TABLE public.forum_threads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES public.forum_categories(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  is_pinned BOOLEAN NOT NULL DEFAULT false,
  is_locked BOOLEAN NOT NULL DEFAULT false,
  is_solved BOOLEAN NOT NULL DEFAULT false,
  view_count INTEGER NOT NULL DEFAULT 0,
  reply_count INTEGER NOT NULL DEFAULT 0,
  upvote_count INTEGER NOT NULL DEFAULT 0,
  last_reply_at TIMESTAMP WITH TIME ZONE,
  last_reply_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Forum Replies
CREATE TABLE public.forum_replies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id UUID NOT NULL REFERENCES public.forum_threads(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  parent_reply_id UUID REFERENCES public.forum_replies(id) ON DELETE CASCADE,
  upvote_count INTEGER NOT NULL DEFAULT 0,
  downvote_count INTEGER NOT NULL DEFAULT 0,
  is_accepted_answer BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Thread/Reply Votes
CREATE TABLE public.forum_votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  thread_id UUID REFERENCES public.forum_threads(id) ON DELETE CASCADE,
  reply_id UUID REFERENCES public.forum_replies(id) ON DELETE CASCADE,
  vote_type TEXT NOT NULL CHECK (vote_type IN ('up', 'down')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, thread_id),
  UNIQUE(user_id, reply_id),
  CHECK ((thread_id IS NOT NULL AND reply_id IS NULL) OR (thread_id IS NULL AND reply_id IS NOT NULL))
);

-- =====================================================
-- COMMUNITY POSTS (Quick Feed)
-- =====================================================

-- Community Posts
CREATE TABLE public.community_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  post_type TEXT NOT NULL DEFAULT 'tip', -- 'tip', 'win', 'question', 'resource', 'general'
  content TEXT NOT NULL,
  image_urls TEXT[] DEFAULT '{}',
  reactions_count INTEGER NOT NULL DEFAULT 0,
  comments_count INTEGER NOT NULL DEFAULT 0,
  shares_count INTEGER NOT NULL DEFAULT 0,
  is_pinned BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Post Reactions
CREATE TABLE public.post_reactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reaction_type TEXT NOT NULL DEFAULT 'like', -- 'like', 'love', 'fire', 'clap', 'mindblown'
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(post_id, user_id)
);

-- Post Comments
CREATE TABLE public.post_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  parent_comment_id UUID REFERENCES public.post_comments(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- =====================================================
-- PROMPT COMMENTS
-- =====================================================

-- Comments on Shared Prompts
CREATE TABLE public.prompt_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  prompt_id UUID NOT NULL REFERENCES public.prompts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  parent_comment_id UUID REFERENCES public.prompt_comments(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- =====================================================
-- SOCIAL TABLES
-- =====================================================

-- User Follows
CREATE TABLE public.user_follows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  follower_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  following_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(follower_id, following_id),
  CHECK (follower_id != following_id)
);

-- DM Conversations
CREATE TABLE public.dm_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_1 UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  participant_2 UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  last_message_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(participant_1, participant_2),
  CHECK (participant_1 < participant_2) -- Ensure consistent ordering
);

-- Direct Messages
CREATE TABLE public.direct_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.dm_conversations(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  read_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- =====================================================
-- INDEXES
-- =====================================================

CREATE INDEX idx_user_xp_user_id ON public.user_xp(user_id);
CREATE INDEX idx_user_xp_level ON public.user_xp(current_level DESC);
CREATE INDEX idx_xp_transactions_user_id ON public.xp_transactions(user_id);
CREATE INDEX idx_xp_transactions_created_at ON public.xp_transactions(created_at DESC);
CREATE INDEX idx_user_streaks_user_id ON public.user_streaks(user_id);
CREATE INDEX idx_user_streaks_current ON public.user_streaks(current_streak DESC);
CREATE INDEX idx_user_badges_user_id ON public.user_badges(user_id);
CREATE INDEX idx_activity_feed_user_id ON public.activity_feed(user_id);
CREATE INDEX idx_activity_feed_created_at ON public.activity_feed(created_at DESC);
CREATE INDEX idx_activity_feed_public ON public.activity_feed(is_public, created_at DESC);
CREATE INDEX idx_challenges_active ON public.challenges(is_active, ends_at);
CREATE INDEX idx_challenge_progress_user ON public.challenge_progress(user_id);
CREATE INDEX idx_forum_threads_category ON public.forum_threads(category_id, created_at DESC);
CREATE INDEX idx_forum_threads_user ON public.forum_threads(user_id);
CREATE INDEX idx_forum_replies_thread ON public.forum_replies(thread_id, created_at);
CREATE INDEX idx_community_posts_user ON public.community_posts(user_id);
CREATE INDEX idx_community_posts_created ON public.community_posts(created_at DESC);
CREATE INDEX idx_post_reactions_post ON public.post_reactions(post_id);
CREATE INDEX idx_prompt_comments_prompt ON public.prompt_comments(prompt_id, created_at);
CREATE INDEX idx_user_follows_follower ON public.user_follows(follower_id);
CREATE INDEX idx_user_follows_following ON public.user_follows(following_id);
CREATE INDEX idx_dm_conversations_participants ON public.dm_conversations(participant_1, participant_2);
CREATE INDEX idx_direct_messages_conversation ON public.direct_messages(conversation_id, created_at DESC);
CREATE INDEX idx_direct_messages_unread ON public.direct_messages(conversation_id, read_at) WHERE read_at IS NULL;

-- =====================================================
-- ENABLE RLS
-- =====================================================

ALTER TABLE public.user_xp ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xp_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_streaks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_feed ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challenge_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prompt_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dm_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.direct_messages ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- RLS POLICIES
-- =====================================================

-- User XP
CREATE POLICY "Users can view all XP records" ON public.user_xp FOR SELECT USING (true);
CREATE POLICY "Users can insert own XP" ON public.user_xp FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own XP" ON public.user_xp FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Service role can manage XP" ON public.user_xp FOR ALL USING (true) WITH CHECK (true);

-- XP Transactions
CREATE POLICY "Users can view own XP transactions" ON public.xp_transactions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Service role can manage XP transactions" ON public.xp_transactions FOR ALL USING (true) WITH CHECK (true);

-- User Streaks
CREATE POLICY "Users can view all streaks" ON public.user_streaks FOR SELECT USING (true);
CREATE POLICY "Users can insert own streak" ON public.user_streaks FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own streak" ON public.user_streaks FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Service role can manage streaks" ON public.user_streaks FOR ALL USING (true) WITH CHECK (true);

-- Badges
CREATE POLICY "Anyone can view non-secret badges" ON public.badges FOR SELECT USING (is_secret = false);
CREATE POLICY "Users with badge can view secret badges" ON public.badges FOR SELECT USING (
  is_secret = true AND EXISTS (
    SELECT 1 FROM public.user_badges WHERE user_badges.badge_id = badges.id AND user_badges.user_id = auth.uid()
  )
);
CREATE POLICY "Admins can manage badges" ON public.badges FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

-- User Badges
CREATE POLICY "Users can view all earned badges" ON public.user_badges FOR SELECT USING (true);
CREATE POLICY "Service role can manage user badges" ON public.user_badges FOR ALL USING (true) WITH CHECK (true);

-- Activity Feed
CREATE POLICY "Anyone can view public activity" ON public.activity_feed FOR SELECT USING (is_public = true);
CREATE POLICY "Users can view own private activity" ON public.activity_feed FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Service role can manage activity" ON public.activity_feed FOR ALL USING (true) WITH CHECK (true);

-- Challenges
CREATE POLICY "Anyone can view active challenges" ON public.challenges FOR SELECT USING (is_active = true);
CREATE POLICY "Admins can manage challenges" ON public.challenges FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

-- Challenge Progress
CREATE POLICY "Users can view own progress" ON public.challenge_progress FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own progress" ON public.challenge_progress FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own progress" ON public.challenge_progress FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Service role can manage progress" ON public.challenge_progress FOR ALL USING (true) WITH CHECK (true);

-- Forum Categories
CREATE POLICY "Anyone can view active categories" ON public.forum_categories FOR SELECT USING (is_active = true);
CREATE POLICY "Admins can manage categories" ON public.forum_categories FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

-- Forum Threads
CREATE POLICY "Anyone can view threads" ON public.forum_threads FOR SELECT USING (true);
CREATE POLICY "Authenticated users can create threads" ON public.forum_threads FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own threads" ON public.forum_threads FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own threads" ON public.forum_threads FOR DELETE USING (auth.uid() = user_id);
CREATE POLICY "Admins can manage threads" ON public.forum_threads FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

-- Forum Replies
CREATE POLICY "Anyone can view replies" ON public.forum_replies FOR SELECT USING (true);
CREATE POLICY "Authenticated users can create replies" ON public.forum_replies FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own replies" ON public.forum_replies FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own replies" ON public.forum_replies FOR DELETE USING (auth.uid() = user_id);

-- Forum Votes
CREATE POLICY "Anyone can view votes" ON public.forum_votes FOR SELECT USING (true);
CREATE POLICY "Users can manage own votes" ON public.forum_votes FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Community Posts
CREATE POLICY "Anyone can view posts" ON public.community_posts FOR SELECT USING (true);
CREATE POLICY "Authenticated users can create posts" ON public.community_posts FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own posts" ON public.community_posts FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own posts" ON public.community_posts FOR DELETE USING (auth.uid() = user_id);

-- Post Reactions
CREATE POLICY "Anyone can view reactions" ON public.post_reactions FOR SELECT USING (true);
CREATE POLICY "Users can manage own reactions" ON public.post_reactions FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Post Comments
CREATE POLICY "Anyone can view post comments" ON public.post_comments FOR SELECT USING (true);
CREATE POLICY "Authenticated users can create comments" ON public.post_comments FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own comments" ON public.post_comments FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own comments" ON public.post_comments FOR DELETE USING (auth.uid() = user_id);

-- Prompt Comments
CREATE POLICY "Anyone can view prompt comments" ON public.prompt_comments FOR SELECT USING (true);
CREATE POLICY "Authenticated users can create prompt comments" ON public.prompt_comments FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own prompt comments" ON public.prompt_comments FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own prompt comments" ON public.prompt_comments FOR DELETE USING (auth.uid() = user_id);

-- User Follows
CREATE POLICY "Anyone can view follows" ON public.user_follows FOR SELECT USING (true);
CREATE POLICY "Users can manage own follows" ON public.user_follows FOR ALL USING (auth.uid() = follower_id) WITH CHECK (auth.uid() = follower_id);

-- DM Conversations
CREATE POLICY "Users can view own conversations" ON public.dm_conversations FOR SELECT USING (auth.uid() = participant_1 OR auth.uid() = participant_2);
CREATE POLICY "Users can create conversations" ON public.dm_conversations FOR INSERT WITH CHECK (auth.uid() = participant_1 OR auth.uid() = participant_2);

-- Direct Messages
CREATE POLICY "Users can view messages in own conversations" ON public.direct_messages FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.dm_conversations 
    WHERE dm_conversations.id = direct_messages.conversation_id 
    AND (dm_conversations.participant_1 = auth.uid() OR dm_conversations.participant_2 = auth.uid())
  )
);
CREATE POLICY "Users can send messages" ON public.direct_messages FOR INSERT WITH CHECK (auth.uid() = sender_id);
CREATE POLICY "Users can update own messages" ON public.direct_messages FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM public.dm_conversations 
    WHERE dm_conversations.id = direct_messages.conversation_id 
    AND (dm_conversations.participant_1 = auth.uid() OR dm_conversations.participant_2 = auth.uid())
  )
);

-- =====================================================
-- DATABASE FUNCTIONS
-- =====================================================

-- Calculate level from XP (logarithmic curve)
CREATE OR REPLACE FUNCTION public.calculate_level_from_xp(xp INTEGER)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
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

-- Get rank name from level
CREATE OR REPLACE FUNCTION public.get_rank_name(level INTEGER)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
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

-- Award XP to user
CREATE OR REPLACE FUNCTION public.award_xp(
  p_user_id UUID,
  p_amount INTEGER,
  p_source_type TEXT,
  p_source_id UUID DEFAULT NULL,
  p_description TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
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

-- Update streak on login
CREATE OR REPLACE FUNCTION public.update_user_streak(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_streak RECORD;
  v_today DATE := CURRENT_DATE;
  v_result JSONB;
  v_streak_broken BOOLEAN := false;
  v_streak_continued BOOLEAN := false;
  v_freeze_used BOOLEAN := false;
BEGIN
  -- Get or create streak record
  SELECT * INTO v_streak FROM public.user_streaks WHERE user_id = p_user_id;
  
  IF v_streak IS NULL THEN
    INSERT INTO public.user_streaks (user_id, current_streak, longest_streak, last_active_date, streak_freezes_remaining)
    VALUES (p_user_id, 1, 1, v_today, 1)
    RETURNING * INTO v_streak;
    
    RETURN jsonb_build_object(
      'current_streak', 1,
      'streak_started', true,
      'freeze_used', false
    );
  END IF;
  
  -- Reset freeze count monthly
  IF v_streak.last_freeze_reset IS NULL OR 
     DATE_TRUNC('month', v_streak.last_freeze_reset) < DATE_TRUNC('month', v_today) THEN
    UPDATE public.user_streaks
    SET streak_freezes_remaining = 1, streak_freezes_used_this_month = 0, last_freeze_reset = v_today
    WHERE user_id = p_user_id;
    v_streak.streak_freezes_remaining := 1;
  END IF;
  
  -- Check if already active today
  IF v_streak.last_active_date = v_today THEN
    RETURN jsonb_build_object(
      'current_streak', v_streak.current_streak,
      'already_active_today', true
    );
  END IF;
  
  -- Check if streak continues (yesterday) or breaks
  IF v_streak.last_active_date = v_today - 1 THEN
    -- Streak continues
    v_streak_continued := true;
    UPDATE public.user_streaks
    SET 
      current_streak = current_streak + 1,
      longest_streak = GREATEST(longest_streak, current_streak + 1),
      last_active_date = v_today,
      updated_at = now()
    WHERE user_id = p_user_id
    RETURNING current_streak INTO v_streak.current_streak;
    
  ELSIF v_streak.last_active_date = v_today - 2 AND v_streak.streak_freezes_remaining > 0 THEN
    -- Use streak freeze
    v_freeze_used := true;
    UPDATE public.user_streaks
    SET 
      current_streak = current_streak + 1,
      longest_streak = GREATEST(longest_streak, current_streak + 1),
      last_active_date = v_today,
      streak_freezes_remaining = streak_freezes_remaining - 1,
      streak_freezes_used_this_month = streak_freezes_used_this_month + 1,
      updated_at = now()
    WHERE user_id = p_user_id
    RETURNING current_streak INTO v_streak.current_streak;
    
  ELSE
    -- Streak broken
    v_streak_broken := true;
    UPDATE public.user_streaks
    SET 
      current_streak = 1,
      last_active_date = v_today,
      updated_at = now()
    WHERE user_id = p_user_id;
    v_streak.current_streak := 1;
  END IF;
  
  RETURN jsonb_build_object(
    'current_streak', v_streak.current_streak,
    'streak_broken', v_streak_broken,
    'streak_continued', v_streak_continued,
    'freeze_used', v_freeze_used,
    'freezes_remaining', v_streak.streak_freezes_remaining - (CASE WHEN v_freeze_used THEN 1 ELSE 0 END)
  );
END;
$$;

-- Get user community stats
CREATE OR REPLACE FUNCTION public.get_user_community_stats(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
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

-- =====================================================
-- INSERT DEFAULT BADGES
-- =====================================================

INSERT INTO public.badges (name, description, icon, category, xp_reward, rarity, requirement_type, requirement_value, is_secret) VALUES
-- Creator Badges
('First Prompt', 'Share your first prompt with the community', '✨', 'creator', 25, 'common', 'prompts_shared', 1, false),
('Prolific Creator', 'Share 25 prompts with the community', '🎨', 'creator', 100, 'uncommon', 'prompts_shared', 25, false),
('Century Club', 'Share 100 prompts with the community', '💯', 'creator', 250, 'rare', 'prompts_shared', 100, false),
('Prompt Machine', 'Share 500 prompts with the community', '🤖', 'creator', 500, 'epic', 'prompts_shared', 500, false),

-- Quality Badges
('Rising Star', 'Receive 10 ratings on your prompts', '⭐', 'quality', 50, 'common', 'ratings_received', 10, false),
('Quality Creator', 'Receive 50 ratings on your prompts', '🌟', 'quality', 150, 'uncommon', 'ratings_received', 50, false),
('Top Rated', 'Maintain a 4.5+ average rating', '👑', 'quality', 200, 'rare', 'average_rating', 45, false),
('Community Favorite', 'Have a prompt copied 100+ times', '💖', 'quality', 300, 'epic', 'single_prompt_copies', 100, false),

-- Social Badges
('Helpful Hand', 'Leave 10 helpful comments', '🤝', 'social', 50, 'common', 'comments_left', 10, false),
('Conversation Starter', 'Create 5 forum threads', '💬', 'social', 75, 'common', 'threads_created', 5, false),
('Popular Voice', 'Get 50 followers', '📢', 'social', 150, 'uncommon', 'followers', 50, false),
('Influencer', 'Get 200 followers', '🎯', 'social', 300, 'rare', 'followers', 200, false),
('Community Leader', 'Get 500 followers', '👔', 'social', 500, 'epic', 'followers', 500, false),

-- Competition Badges
('Podium Finish', 'Finish in top 3 weekly', '🥉', 'competition', 100, 'uncommon', 'weekly_top_3', 1, false),
('Leaderboard Regular', 'Finish in top 10 for 4 weeks', '📊', 'competition', 200, 'rare', 'weekly_top_10_streak', 4, false),
('Undisputed Champion', 'Reach #1 on the leaderboard', '🏆', 'competition', 500, 'legendary', 'rank_1', 1, false),

-- Streak Badges
('Week Warrior', 'Maintain a 7-day streak', '🔥', 'streak', 50, 'common', 'streak_days', 7, false),
('Fortnight Fighter', 'Maintain a 14-day streak', '🔥', 'streak', 100, 'uncommon', 'streak_days', 14, false),
('Month Master', 'Maintain a 30-day streak', '🔥', 'streak', 200, 'rare', 'streak_days', 30, false),
('Quarter Champion', 'Maintain a 90-day streak', '💎', 'streak', 400, 'epic', 'streak_days', 90, false),
('Year Legend', 'Maintain a 365-day streak', '👑', 'streak', 1000, 'legendary', 'streak_days', 365, false),

-- Challenge Badges
('Challenge Accepted', 'Complete your first challenge', '🎯', 'challenge', 50, 'common', 'challenges_completed', 1, false),
('Challenge Hunter', 'Complete 10 challenges', '🏹', 'challenge', 150, 'uncommon', 'challenges_completed', 10, false),
('Challenge Master', 'Complete 50 challenges', '⚔️', 'challenge', 400, 'rare', 'challenges_completed', 50, false),

-- Secret Badges
('Night Owl', 'Use the app between 2-4 AM', '🦉', 'secret', 50, 'uncommon', 'night_activity', 1, true),
('Early Bird', 'Use the app between 5-6 AM', '🐦', 'secret', 50, 'uncommon', 'early_activity', 1, true),
('Easter Egg Hunter', 'Find a hidden feature', '🥚', 'secret', 100, 'rare', 'easter_egg', 1, true);

-- =====================================================
-- INSERT DEFAULT FORUM CATEGORIES
-- =====================================================

INSERT INTO public.forum_categories (name, slug, description, icon, display_order) VALUES
('Tool Tips & Tricks', 'tips-tricks', 'Share tips and tricks for using the tools effectively', '💡', 1),
('Workflows & Automations', 'workflows', 'Share your workflows and automation strategies', '⚙️', 2),
('Prompt Engineering', 'prompt-engineering', 'Discuss prompt crafting techniques and best practices', '✨', 3),
('Success Stories', 'success-stories', 'Share your wins and success stories', '🏆', 4),
('Questions & Help', 'questions', 'Ask questions and get help from the community', '❓', 5),
('Feature Requests', 'feature-requests', 'Suggest new features and improvements', '🚀', 6),
('General Discussion', 'general', 'General chat about anything related to the platform', '💬', 7);

-- =====================================================
-- ENABLE REALTIME
-- =====================================================

ALTER PUBLICATION supabase_realtime ADD TABLE public.activity_feed;
ALTER PUBLICATION supabase_realtime ADD TABLE public.community_posts;
ALTER PUBLICATION supabase_realtime ADD TABLE public.direct_messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.forum_replies;
