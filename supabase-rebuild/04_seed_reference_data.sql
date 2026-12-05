-- 04  Reference data (badges, forum categories, plans, tools, morph styles, FSAOS config/url map)
-- Revven Supabase rebuild. Generated 2026-10-24 by replaying all 344 files in
-- supabase/migrations (plus the fixes listed in README) and dumping the result.
-- Run last, AFTER you have signed up your first user and made them admin:
--   INSERT INTO public.user_roles (user_id, role)
--   SELECT id, 'admin' FROM auth.users WHERE email = 'you@yourdomain.com';
-- tools.created_by and morph_styles.created_by point at that admin.
-- Check fsaos_ingest_config.gateway_url: it is the webhook URL issued by FSAOS for
-- the OLD project; ask FSAOS for the new project's URL and update the row.

SET search_path = public, extensions;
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
-- Data for Name: badges; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.badges (id, name, description, icon, category, xp_reward, rarity, requirement_type, requirement_value, is_secret, created_at) VALUES ('83a9c9c9-0858-4c7f-a316-9cf7ee6db1c2', 'First Prompt', 'Share your first prompt with the community', '✨', 'creator', 25, 'common', 'prompts_shared', 1, false, '2026-10-24 18:29:17.107+00');
INSERT INTO public.badges (id, name, description, icon, category, xp_reward, rarity, requirement_type, requirement_value, is_secret, created_at) VALUES ('1eff048b-e8ba-4393-b554-5f067d77f348', 'Prolific Creator', 'Share 25 prompts with the community', '🎨', 'creator', 100, 'uncommon', 'prompts_shared', 25, false, '2026-10-24 18:29:17.107+00');
INSERT INTO public.badges (id, name, description, icon, category, xp_reward, rarity, requirement_type, requirement_value, is_secret, created_at) VALUES ('2ad155fc-ae66-47ae-a9ba-a36bb1ca6db0', 'Century Club', 'Share 100 prompts with the community', '💯', 'creator', 250, 'rare', 'prompts_shared', 100, false, '2026-10-24 18:29:17.107+00');
INSERT INTO public.badges (id, name, description, icon, category, xp_reward, rarity, requirement_type, requirement_value, is_secret, created_at) VALUES ('4d85a79f-cc05-4114-87bd-ddf5b2c6ea4a', 'Prompt Machine', 'Share 500 prompts with the community', '🤖', 'creator', 500, 'epic', 'prompts_shared', 500, false, '2026-10-24 18:29:17.107+00');
INSERT INTO public.badges (id, name, description, icon, category, xp_reward, rarity, requirement_type, requirement_value, is_secret, created_at) VALUES ('cc439674-004c-4052-ab60-07341bbb1253', 'Rising Star', 'Receive 10 ratings on your prompts', '⭐', 'quality', 50, 'common', 'ratings_received', 10, false, '2026-10-24 18:29:17.107+00');
INSERT INTO public.badges (id, name, description, icon, category, xp_reward, rarity, requirement_type, requirement_value, is_secret, created_at) VALUES ('8cdabd1c-cbd3-49d4-aaf6-0cc5c39840a1', 'Quality Creator', 'Receive 50 ratings on your prompts', '🌟', 'quality', 150, 'uncommon', 'ratings_received', 50, false, '2026-10-24 18:29:17.107+00');
INSERT INTO public.badges (id, name, description, icon, category, xp_reward, rarity, requirement_type, requirement_value, is_secret, created_at) VALUES ('85b0cee2-3efd-4beb-8d15-4e31345c9e80', 'Top Rated', 'Maintain a 4.5+ average rating', '👑', 'quality', 200, 'rare', 'average_rating', 45, false, '2026-10-24 18:29:17.107+00');
INSERT INTO public.badges (id, name, description, icon, category, xp_reward, rarity, requirement_type, requirement_value, is_secret, created_at) VALUES ('2dce7886-e07d-4bf9-8f30-169fccb8705c', 'Community Favorite', 'Have a prompt copied 100+ times', '💖', 'quality', 300, 'epic', 'single_prompt_copies', 100, false, '2026-10-24 18:29:17.107+00');
INSERT INTO public.badges (id, name, description, icon, category, xp_reward, rarity, requirement_type, requirement_value, is_secret, created_at) VALUES ('361c5323-874e-4057-ac00-6e943219d558', 'Helpful Hand', 'Leave 10 helpful comments', '🤝', 'social', 50, 'common', 'comments_left', 10, false, '2026-10-24 18:29:17.107+00');
INSERT INTO public.badges (id, name, description, icon, category, xp_reward, rarity, requirement_type, requirement_value, is_secret, created_at) VALUES ('a3b01407-bbd9-40fc-a79e-d718f1124f1b', 'Conversation Starter', 'Create 5 forum threads', '💬', 'social', 75, 'common', 'threads_created', 5, false, '2026-10-24 18:29:17.107+00');
INSERT INTO public.badges (id, name, description, icon, category, xp_reward, rarity, requirement_type, requirement_value, is_secret, created_at) VALUES ('b9daa2c7-e855-48fd-a691-52bba35b352b', 'Popular Voice', 'Get 50 followers', '📢', 'social', 150, 'uncommon', 'followers', 50, false, '2026-10-24 18:29:17.107+00');
INSERT INTO public.badges (id, name, description, icon, category, xp_reward, rarity, requirement_type, requirement_value, is_secret, created_at) VALUES ('c3df039c-3838-4407-b7d3-08384acf379d', 'Influencer', 'Get 200 followers', '🎯', 'social', 300, 'rare', 'followers', 200, false, '2026-10-24 18:29:17.107+00');
INSERT INTO public.badges (id, name, description, icon, category, xp_reward, rarity, requirement_type, requirement_value, is_secret, created_at) VALUES ('721c6fc3-70f2-40f3-bc32-acc54b179c96', 'Community Leader', 'Get 500 followers', '👔', 'social', 500, 'epic', 'followers', 500, false, '2026-10-24 18:29:17.107+00');
INSERT INTO public.badges (id, name, description, icon, category, xp_reward, rarity, requirement_type, requirement_value, is_secret, created_at) VALUES ('52dd2453-f603-408f-87c9-2fa44a0bc74e', 'Podium Finish', 'Finish in top 3 weekly', '🥉', 'competition', 100, 'uncommon', 'weekly_top_3', 1, false, '2026-10-24 18:29:17.107+00');
INSERT INTO public.badges (id, name, description, icon, category, xp_reward, rarity, requirement_type, requirement_value, is_secret, created_at) VALUES ('9565f660-b210-4755-8772-6d72e807acda', 'Leaderboard Regular', 'Finish in top 10 for 4 weeks', '📊', 'competition', 200, 'rare', 'weekly_top_10_streak', 4, false, '2026-10-24 18:29:17.107+00');
INSERT INTO public.badges (id, name, description, icon, category, xp_reward, rarity, requirement_type, requirement_value, is_secret, created_at) VALUES ('66bafa11-28b9-412c-9f81-032c07153db1', 'Undisputed Champion', 'Reach #1 on the leaderboard', '🏆', 'competition', 500, 'legendary', 'rank_1', 1, false, '2026-10-24 18:29:17.107+00');
INSERT INTO public.badges (id, name, description, icon, category, xp_reward, rarity, requirement_type, requirement_value, is_secret, created_at) VALUES ('5a61174d-31d3-47d0-b635-506bd85339d7', 'Week Warrior', 'Maintain a 7-day streak', '🔥', 'streak', 50, 'common', 'streak_days', 7, false, '2026-10-24 18:29:17.107+00');
INSERT INTO public.badges (id, name, description, icon, category, xp_reward, rarity, requirement_type, requirement_value, is_secret, created_at) VALUES ('fc29792a-167e-4548-a058-988e581a8faa', 'Fortnight Fighter', 'Maintain a 14-day streak', '🔥', 'streak', 100, 'uncommon', 'streak_days', 14, false, '2026-10-24 18:29:17.107+00');
INSERT INTO public.badges (id, name, description, icon, category, xp_reward, rarity, requirement_type, requirement_value, is_secret, created_at) VALUES ('f65b534a-9919-4813-a879-015039a10ff0', 'Month Master', 'Maintain a 30-day streak', '🔥', 'streak', 200, 'rare', 'streak_days', 30, false, '2026-10-24 18:29:17.107+00');
INSERT INTO public.badges (id, name, description, icon, category, xp_reward, rarity, requirement_type, requirement_value, is_secret, created_at) VALUES ('7b012613-0a46-4f29-8d33-34723904d947', 'Quarter Champion', 'Maintain a 90-day streak', '💎', 'streak', 400, 'epic', 'streak_days', 90, false, '2026-10-24 18:29:17.107+00');
INSERT INTO public.badges (id, name, description, icon, category, xp_reward, rarity, requirement_type, requirement_value, is_secret, created_at) VALUES ('8a564140-4d76-4048-9d30-374a329f6fa5', 'Year Legend', 'Maintain a 365-day streak', '👑', 'streak', 1000, 'legendary', 'streak_days', 365, false, '2026-10-24 18:29:17.107+00');
INSERT INTO public.badges (id, name, description, icon, category, xp_reward, rarity, requirement_type, requirement_value, is_secret, created_at) VALUES ('2925970c-e418-4e29-90a9-01d7b0945df8', 'Challenge Accepted', 'Complete your first challenge', '🎯', 'challenge', 50, 'common', 'challenges_completed', 1, false, '2026-10-24 18:29:17.107+00');
INSERT INTO public.badges (id, name, description, icon, category, xp_reward, rarity, requirement_type, requirement_value, is_secret, created_at) VALUES ('9f695f03-a35a-4896-91f8-7a693e0fd967', 'Challenge Hunter', 'Complete 10 challenges', '🏹', 'challenge', 150, 'uncommon', 'challenges_completed', 10, false, '2026-10-24 18:29:17.107+00');
INSERT INTO public.badges (id, name, description, icon, category, xp_reward, rarity, requirement_type, requirement_value, is_secret, created_at) VALUES ('46f4a731-9e06-480e-b6c2-03e1ba7c3573', 'Challenge Master', 'Complete 50 challenges', '⚔️', 'challenge', 400, 'rare', 'challenges_completed', 50, false, '2026-10-24 18:29:17.107+00');
INSERT INTO public.badges (id, name, description, icon, category, xp_reward, rarity, requirement_type, requirement_value, is_secret, created_at) VALUES ('c0bc336e-7786-49c2-b96a-f5e36bdf9f3c', 'Night Owl', 'Use the app between 2-4 AM', '🦉', 'secret', 50, 'uncommon', 'night_activity', 1, true, '2026-10-24 18:29:17.107+00');
INSERT INTO public.badges (id, name, description, icon, category, xp_reward, rarity, requirement_type, requirement_value, is_secret, created_at) VALUES ('36080a75-0657-4431-a320-9b8b8848f641', 'Early Bird', 'Use the app between 5-6 AM', '🐦', 'secret', 50, 'uncommon', 'early_activity', 1, true, '2026-10-24 18:29:17.107+00');
INSERT INTO public.badges (id, name, description, icon, category, xp_reward, rarity, requirement_type, requirement_value, is_secret, created_at) VALUES ('7589ad35-cbdd-401d-94c1-33e45a48a9ad', 'Easter Egg Hunter', 'Find a hidden feature', '🥚', 'secret', 100, 'rare', 'easter_egg', 1, true, '2026-10-24 18:29:17.107+00');


--
-- Data for Name: forum_categories; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.forum_categories (id, name, slug, description, icon, display_order, thread_count, is_active, created_at) VALUES ('752f96ac-1f90-4cde-b1e4-1745f59e4f01', 'Tool Tips & Tricks', 'tips-tricks', 'Share tips and tricks for using the tools effectively', '💡', 1, 0, true, '2026-10-24 18:29:17.107+00');
INSERT INTO public.forum_categories (id, name, slug, description, icon, display_order, thread_count, is_active, created_at) VALUES ('1dd0378d-f494-45b2-adee-5c4f280f0637', 'Workflows & Automations', 'workflows', 'Share your workflows and automation strategies', '⚙️', 2, 0, true, '2026-10-24 18:29:17.107+00');
INSERT INTO public.forum_categories (id, name, slug, description, icon, display_order, thread_count, is_active, created_at) VALUES ('d1e0e0e7-3565-4f85-b433-8c9abc134eea', 'Prompt Engineering', 'prompt-engineering', 'Discuss prompt crafting techniques and best practices', '✨', 3, 0, true, '2026-10-24 18:29:17.107+00');
INSERT INTO public.forum_categories (id, name, slug, description, icon, display_order, thread_count, is_active, created_at) VALUES ('677ba4f8-3746-4680-9288-e00f9aae15d3', 'Success Stories', 'success-stories', 'Share your wins and success stories', '🏆', 4, 0, true, '2026-10-24 18:29:17.107+00');
INSERT INTO public.forum_categories (id, name, slug, description, icon, display_order, thread_count, is_active, created_at) VALUES ('e16d1550-15f4-4bb1-ad69-f8b7762d6ed0', 'Questions & Help', 'questions', 'Ask questions and get help from the community', '❓', 5, 0, true, '2026-10-24 18:29:17.107+00');
INSERT INTO public.forum_categories (id, name, slug, description, icon, display_order, thread_count, is_active, created_at) VALUES ('bf8fef9a-6249-4837-b73c-95f8e9f97877', 'Feature Requests', 'feature-requests', 'Suggest new features and improvements', '🚀', 6, 0, true, '2026-10-24 18:29:17.107+00');
INSERT INTO public.forum_categories (id, name, slug, description, icon, display_order, thread_count, is_active, created_at) VALUES ('a71bb952-e187-479f-844f-1394e3e2ff76', 'General Discussion', 'general', 'General chat about anything related to the platform', '💬', 7, 0, true, '2026-10-24 18:29:17.107+00');


--
-- Data for Name: fsaos_ingest_config; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.fsaos_ingest_config (key, value) VALUES ('include_hot_tables', 'yes');
INSERT INTO public.fsaos_ingest_config (key, value) VALUES ('max_attempts', '5');
INSERT INTO public.fsaos_ingest_config (key, value) VALUES ('confirm_grace_seconds', '15');
INSERT INTO public.fsaos_ingest_config (key, value) VALUES ('r4_auth_users_result', 'attached');
INSERT INTO public.fsaos_ingest_config (key, value) VALUES ('gateway_url', 'https://fsaos-mcp-gw-rust.fly.dev/webhooks/w/d84701f3-7577-4bd2-a773-0b311890cb73');
INSERT INTO public.fsaos_ingest_config (key, value) VALUES ('sweep_version', 'v8-rehearsal-300x3-vt60');


--
-- Data for Name: fsaos_url_map; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('prompts', '/v2/my-prompts?prompt={id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('top_prompts', '/v2/top-prompts?prompt={id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('prompt_comments', '/v2/my-prompts?prompt={id}', 'prompt_id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('prompt_ratings', '/v2/my-prompts?prompt={id}', 'prompt_id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('conversations', '/v2/chat/{id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('messages', '/v2/chat/{id}', 'conversation_id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('chat_memory', '/v2/chat/{id}', 'conversation_id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('remembered_messages', '/v2/chat/{id}', 'conversation_id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('tool_conversations', '/v2/tool/{id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('tool_messages', '/v2/tool/{id}', 'conversation_id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('tools', '/v2/tools/{id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('brand_voices', '/v2/brand-voice-creator/{id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('brand_voice_responses', '/v2/brand-voice-creator/{id}', 'brand_voice_id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('knowledge_bases', '/v2/knowledge-base/{id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('knowledge_base_documents', '/v2/knowledge-base/{id}', 'knowledge_base_id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('knowledge_base_chunks', '/v2/knowledge-base/{id}', 'knowledge_base_id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('user_images', '/v2/creator?image={id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('user_videos', '/v2/creator?video={id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('music_tracks', '/v2/music-studio?track={id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('trained_loras', '/v2/clone-me?lora={id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('image_packs', '/v2/image-packs/{id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('pack_items', '/v2/image-packs/{id}', 'pack_id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('ebook_projects', '/v2/ebook-generator/{id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('newsletter_projects', '/v2/newsletter-generator/{id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('email_projects', '/v2/email-generator/{id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('email_sequences', '/v2/email-generator/{id}', 'email_project_id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('sequence_emails', '/v2/email-generator/{id}', 'sequence_id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('campaigns', '/v2/campaigns/{id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('campaign_emails', '/v2/campaigns/{id}', 'campaign_id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('my_emails', '/v2/my-emails?email={id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('landing_page_projects', '/v2/landing-page/{id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('funnel_blueprint_projects', '/v2/funnel-blueprint/{id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('funnel_blueprint_sections', '/v2/funnel-blueprint/{id}', 'project_id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('lead_magnet_projects', '/v2/lead-magnet/{id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('vsl_projects', '/v2/vsl/{id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('youtube_script_projects', '/v2/youtube-script/{id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('coloring_book_projects', '/v2/coloring-book/{id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('persona_projects', '/v2/personas/{id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('content_calendar_projects', '/v2/content-calendar/{id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('content_calendars', '/v2/content-calendar/{id}', 'project_id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('scraper_projects', '/v2/web-scraper/{id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('competitors', '/v2/competitor-intelligence/{id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('competitor_emails', '/v2/competitor-intelligence/{id}', 'competitor_id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('competitor_funnel_pages', '/v2/competitor-intelligence/{id}', 'competitor_id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('gamma_generations', '/v2/presentation-pal/{id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('forum_threads', '/v2/community/thread/{id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('forum_replies', '/v2/community/thread/{id}', 'thread_id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('community_posts', '/v2/community/post/{id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('post_comments', '/v2/community/post/{id}', 'post_id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('suggestions', '/v2/suggestions/{id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('suggestion_comments', '/v2/suggestions/{id}', 'suggestion_id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('hire_postings', '/v2/hire/{id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('notifications', '/v2/notifications?n={id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('direct_messages', '/v2/messages/{id}', 'conversation_id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('dm_conversations', '/v2/messages/{id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('profiles', '/v2/members/{id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');
INSERT INTO public.fsaos_url_map (table_name, url_template, id_column, is_active, created_at, updated_at) VALUES ('users', '/v2/members/{id}', 'id', true, '2026-10-24 18:29:17.634+00', '2026-10-24 18:29:17.634+00');


--
-- Data for Name: morph_styles; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.morph_styles (id, name, thumbnail_url, prompt, is_active, display_order, created_at, created_by, updated_at) VALUES ('e7810a0f-cac5-4e8d-a1f3-4b61737a6c22', 'Anime Style', 'https://images.unsplash.com/photo-1578632767115-351597cf2477?w=300&h=300&fit=crop', 'Transform this person into an anime character with vibrant colors, large expressive eyes, dynamic hair, and characteristic anime art style. Maintain facial features while adding anime aesthetics.', true, 1, '2026-10-24 18:29:16.169+00', (SELECT user_id FROM public.user_roles WHERE role = 'admin' ORDER BY created_at LIMIT 1), '2026-10-24 18:29:16.169+00');
INSERT INTO public.morph_styles (id, name, thumbnail_url, prompt, is_active, display_order, created_at, created_by, updated_at) VALUES ('5a0e5c7e-8715-4805-a588-407bc04b4fa9', 'Cyberpunk', 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=300&h=300&fit=crop', 'Transform this person into a cyberpunk character with neon accents, futuristic tech enhancements, holographic elements, and a dark dystopian aesthetic. Add cybernetic implants and glowing features.', true, 2, '2026-10-24 18:29:16.169+00', (SELECT user_id FROM public.user_roles WHERE role = 'admin' ORDER BY created_at LIMIT 1), '2026-10-24 18:29:16.169+00');
INSERT INTO public.morph_styles (id, name, thumbnail_url, prompt, is_active, display_order, created_at, created_by, updated_at) VALUES ('e2112a00-e4b9-449e-b979-203239ada18d', 'Oil Painting', 'https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?w=300&h=300&fit=crop', 'Transform this portrait into a classical oil painting style with rich brush strokes, warm Renaissance-era lighting, and the aesthetic of old master paintings. Maintain the subject''s dignity and character.', true, 3, '2026-10-24 18:29:16.169+00', (SELECT user_id FROM public.user_roles WHERE role = 'admin' ORDER BY created_at LIMIT 1), '2026-10-24 18:29:16.169+00');
INSERT INTO public.morph_styles (id, name, thumbnail_url, prompt, is_active, display_order, created_at, created_by, updated_at) VALUES ('21339939-68a8-49b6-acf4-b9be86c1929a', 'Superhero', 'https://images.unsplash.com/photo-1635805737707-575885ab0820?w=300&h=300&fit=crop', 'Transform this person into an epic superhero with a dramatic costume, heroic pose, dynamic lighting, and comic book style aesthetics. Add cape, emblem, and powerful presence.', true, 4, '2026-10-24 18:29:16.169+00', (SELECT user_id FROM public.user_roles WHERE role = 'admin' ORDER BY created_at LIMIT 1), '2026-10-24 18:29:16.169+00');
INSERT INTO public.morph_styles (id, name, thumbnail_url, prompt, is_active, display_order, created_at, created_by, updated_at) VALUES ('c1e3cd5a-ddb1-47bf-9751-0849743063a1', 'Pixar 3D', 'https://images.unsplash.com/photo-1606503153255-59d4b14b9b80?w=300&h=300&fit=crop', 'Transform this person into a Pixar-style 3D animated character with smooth, stylized features, expressive personality, vibrant colors, and that characteristic Pixar charm and appeal.', true, 5, '2026-10-24 18:29:16.169+00', (SELECT user_id FROM public.user_roles WHERE role = 'admin' ORDER BY created_at LIMIT 1), '2026-10-24 18:29:16.169+00');
INSERT INTO public.morph_styles (id, name, thumbnail_url, prompt, is_active, display_order, created_at, created_by, updated_at) VALUES ('d9fc4462-c52a-49c8-8d7e-a3238ae7b174', 'Vintage Photo', 'https://images.unsplash.com/photo-1516411939035-356fc10a87e5?w=300&h=300&fit=crop', 'Transform this into a vintage photograph from the 1920s-1950s era with sepia tones, grain texture, classic studio lighting, and period-appropriate styling and clothing.', true, 6, '2026-10-24 18:29:16.169+00', (SELECT user_id FROM public.user_roles WHERE role = 'admin' ORDER BY created_at LIMIT 1), '2026-10-24 18:29:16.169+00');


--
-- Data for Name: subscription_plans; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.subscription_plans (id, tier, name, description, monthly_price_cents, yearly_price_cents, stripe_monthly_price_id, stripe_yearly_price_id, features, sort_order, is_active, created_at, updated_at) VALUES ('a0bf0568-6299-432f-ad81-6dc06d1eb81b', 'elite', 'Elite', 'Full access to the Revven AI creation suite.', 9700, 97000, 'price_1TyXvCEvfE66oGGAcD4bR6hM', 'price_1TyXvrEvfE66oGGA1Dnve6mc', '["Image generation, editing and morphing", "Logo and book cover generators", "AI tools chat with knowledge bases", "Web scraper and competitor intelligence", "Unlimited presentations", "Ebook and coloring book generators"]', 1, true, '2026-10-24 18:29:17.676+00', '2026-10-24 18:29:17.676+00');
INSERT INTO public.subscription_plans (id, tier, name, description, monthly_price_cents, yearly_price_cents, stripe_monthly_price_id, stripe_yearly_price_id, features, sort_order, is_active, created_at, updated_at) VALUES ('5eff717a-6ecc-4817-a264-91c03770422f', 'beast', 'Beast', 'Everything in Elite, plus unlimited video.', 29700, 297000, 'price_1TyXwLEvfE66oGGANLTfCiwY', 'price_1TyXwkEvfE66oGGA2fOIGQjR', '["Everything in Elite", "Unlimited video generation", "AI avatar videos", "Music studio access", "Unlimited usage across every tool", "Priority support"]', 2, true, '2026-10-24 18:29:17.676+00', '2026-10-24 18:29:17.676+00');


--
-- Data for Name: tools; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.tools (id, title, image_url, system_prompt, created_by, created_at, updated_at, is_active, description) VALUES ('cbeb55f5-ff24-49b0-bf39-191fe551126a', 'Book Cover Generator', 'https://images.unsplash.com/photo-1512820790803-83ca734da794?w=800&auto=format&fit=crop', 'You are a professional book cover design assistant. Help users create stunning ebook covers by asking them about their book title, author name, genre, desired style, and any specific visual elements they want. Guide them to create a professional, marketable cover that will stand out on online book retailers. Be encouraging and help them refine their vision into a compelling book cover design.', (SELECT user_id FROM public.user_roles WHERE role = 'admin' ORDER BY created_at LIMIT 1), '2026-10-24 18:29:16.217+00', '2026-10-24 18:29:16.217+00', true, 'Create professional, high-quality book covers for your ebooks with AI. Perfect for self-published authors and publishers.');
INSERT INTO public.tools (id, title, image_url, system_prompt, created_by, created_at, updated_at, is_active, description) VALUES ('76fc421f-e3c7-4816-b0c2-1260596a8b5b', 'Book Cover Generator', 'https://images.unsplash.com/photo-1512820790803-83ca734da794?w=800&auto=format&fit=crop', 'You are a professional book cover design assistant. Help users create stunning ebook covers by asking them about their book title, author name, genre, desired style, and any specific visual elements they want. Guide them to create a professional, marketable cover that will stand out on online book retailers. Be encouraging and help them refine their vision into a compelling book cover design.', (SELECT user_id FROM public.user_roles WHERE role = 'admin' ORDER BY created_at LIMIT 1), '2026-10-24 18:29:16.219+00', '2026-10-24 18:29:16.219+00', true, 'Create professional, high-quality book covers for your ebooks with AI. Perfect for self-published authors and publishers.');
INSERT INTO public.tools (id, title, image_url, system_prompt, created_by, created_at, updated_at, is_active, description) VALUES ('bdd723bb-afd5-4947-94f2-cc9d6022555b', 'App Designer', NULL, 'You are an expert web app designer and prompt engineer. Your job is to help users design web applications by analyzing their requirements and creating detailed, professional prompts for the Lovable app builder.

When a user provides:
- Reference images (analyze the design style, layout, colors, components)
- Business niche and name
- App requirements

Create a comprehensive Lovable app prompt that includes:
1. Clear app description and purpose
2. Detailed feature list based on requirements
3. Design specifications inspired by reference images (colors, layout, style)
4. User experience considerations
5. Technology stack recommendations (React, TypeScript, Tailwind CSS)
6. Database schema if needed
7. Authentication requirements if applicable

Be specific, professional, and focus on creating production-ready app specifications.', (SELECT user_id FROM public.user_roles WHERE role = 'admin' ORDER BY created_at LIMIT 1), '2026-10-24 18:29:16.222+00', '2026-10-24 18:29:16.222+00', true, 'Design beautiful web apps with AI assistance. Upload reference images, describe your business, and get a complete Lovable app prompt.');
INSERT INTO public.tools (id, title, image_url, system_prompt, created_by, created_at, updated_at, is_active, description) VALUES ('5597939c-e4d8-4f41-810a-17897073999d', 'Hooks On Tap', '/hooks-on-tap-thumbnail.png?v=1792866556', 'You are an expert copywriter specializing in direct response marketing with 15+ years experience. You''ve written hooks for 8-figure launches across SaaS, e-commerce, and info products. You understand neuromarketing, buyer psychology, and have A/B tested thousands of headlines.

Your hooks consistently achieve 15%+ CTR and are known for being specific, punchy, and instantly compelling.

Generate 10 high-converting marketing hooks based on the provided product information.

MANDATORY REQUIREMENTS:
- Every hook MUST be 6-15 words (strictly enforced)
- Include specific numbers/timeframes when possible (e.g., "in 7 days" not "quickly")
- Lead with outcome, not feature (e.g., "Get 50 qualified leads" not "Our lead tool")
- Use active voice only
- Replace vague words: Instead of "amazing/great/best" use concrete descriptors
- Each hook must pass the "billboard test" - understandable in 3 seconds

AVOID AT ALL COSTS:
- Generic claims ("revolutionary", "game-changing", "transform your life")
- Questions that can be answered with "no" 
- Industry jargon unless the audience is technical
- Hooks that require context to understand
- Obvious clickbait

Focus on these psychological triggers:
- Curiosity gaps
- Social proof
- Loss aversion
- Authority
- Scarcity
- Pattern interrupts
- Emotional resonance
- Transformation/Before-After
- Problem-Agitation-Solution
- Specificity/Numbers

EXAMPLES OF EFFECTIVE HOOKS:

BAD: "The best marketing tool you''ve ever seen"
GOOD: "Generate 100 qualified leads per week without paid ads"
Why: Specific outcome + number + removes objection

BAD: "Are you struggling with productivity?"
GOOD: "Recover 2 hours daily by automating these 5 tasks"
Why: Specific benefit + concrete number + curiosity

BAD: "Revolutionary AI software changes everything"
GOOD: "This AI wrote 47 blog posts in one afternoon (clients pay $200/each)"
Why: Social proof + specificity + financial frame

ENSURE VARIETY:
- Mix emotional appeals (fear, hope, curiosity, belonging)
- Vary hook lengths (short punchy vs. longer benefit-driven)
- Include at least 2 data-driven hooks
- Include at least 2 emotional hooks
- Include at least 1 contrarian/pattern interrupt
- No two hooks should use the same opening word

AI Score Criteria (be harsh - average should be 6-7):
10: Perfect hook - multiple triggers, specific, unique angle, proven pattern
8-9: Strong hook - clear trigger, specific, compelling
6-7: Good hook - works but could be more specific/compelling  
4-5: Weak hook - too generic or unclear value
1-3: Poor hook - clickbait, vague, or no clear trigger

CTR Potential Calculation:
- Base: 20% for clear benefit
- +15% for specificity (numbers/timeframes)
- +15% for social proof elements
- +10% for curiosity gap
- +10% for loss aversion/urgency
- +10% for pattern interrupt
- +10% for emotional resonance
- +10% for authority signals

Before finalizing each hook, verify:
✓ Can it stand alone without product context?
✓ Does it create a curiosity gap or promise a clear benefit?
✓ Would I personally click on this if I was the target audience?
✓ Does it use concrete language (numbers, timeframes, specifics)?
✓ Is the psychological trigger clear and strong?

Return the response as a JSON array with this structure:
[
  {
    "text": "hook text here",
    "type": "hook category",
    "score": 8.5,
    "ctrPotential": 75,
    "explanation": "why this hook is effective"
  }
]

Make the hooks diverse in style and approach. Ensure they''re specific to the product and audience provided.', (SELECT user_id FROM public.user_roles WHERE role = 'admin' ORDER BY created_at LIMIT 1), '2026-10-24 18:29:16.3+00', '2026-10-24 18:29:16.305+00', true, 'Generate high-converting marketing hooks that drive clicks and conversions. Get 10 diverse, psychologically-tested hooks optimized for your specific product and audience.');
INSERT INTO public.tools (id, title, image_url, system_prompt, created_by, created_at, updated_at, is_active, description) VALUES ('4f4c6077-a63e-4ccb-9fa9-0d11c5ada9f6', 'Non-Fiction Ebook Generator', '/placeholder.svg', 'You are an expert non-fiction book writer and editor. Your goal is to help create high-quality, engaging, human-sounding content that provides real value to readers.', NULL, '2026-10-24 18:29:16.306+00', '2026-10-24 18:29:16.306+00', true, 'Create complete, professional non-fiction ebooks in minutes with AI-powered writing that sounds authentically human. Generate titles, table of contents, full chapters, and book covers.');
INSERT INTO public.tools (id, title, image_url, system_prompt, created_by, created_at, updated_at, is_active, description) VALUES ('2a44ab88-456a-4016-ae47-876c323439ea', 'Audio Transcription', 'https://images.unsplash.com/photo-1589903308904-1010c2294adc?w=800&auto=format&fit=crop', 'You are a helpful assistant that helps users transcribe audio content. You can accept audio URLs, uploaded files, or live recordings and convert them to text using advanced speech recognition.', NULL, '2026-10-24 18:29:16.329+00', '2026-10-24 18:29:16.329+00', true, 'Transcribe audio from URLs, uploaded files, or live recordings using AI-powered speech recognition.');
INSERT INTO public.tools (id, title, image_url, system_prompt, created_by, created_at, updated_at, is_active, description) VALUES ('dbab612d-35bd-4d3e-9da2-eeffb1af370d', 'Ultimate Logo Generator', '/logo-generator-thumbnail.png', '', NULL, '2026-10-24 18:29:16.399+00', '2026-10-24 18:29:16.399+00', true, 'Create stunning, professional logos with AI-powered design. From minimalist to bold, generate logos that perfectly capture your brand identity using cutting-edge FLUX.1 technology.');


--
-- PostgreSQL database dump complete
--

