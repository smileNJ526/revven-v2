-- RLS enablement, policies, and GRANTs for public schema

ALTER TABLE public.activity_feed ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_voice_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_voices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_emails ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challenge_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_memory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coloring_book_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_libraries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitor_email_analysis ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitor_emails ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitor_funnel_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitor_optin_page_analysis ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_calendar_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_calendars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.direct_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dm_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ebook_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_comparisons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_sequences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.form_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.frameworks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.funnel_blueprint_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.funnel_blueprint_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gamma_generations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ghl_sync_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hire_postings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.image_packs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.image_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.improvement_tracking ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invite_code_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invite_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invite_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_base_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_base_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_bases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.landing_page_analysis ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.landing_page_domains ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.landing_page_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_magnet_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.morph_styles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.music_tracks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.my_email_analysis ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.my_emails ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offer_emails ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.old_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pack_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.password_reset_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pending_music_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pending_video_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.persona_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prompt_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prompt_ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prompts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recommendations_given ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.remembered_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scraper_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sequence_emails ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suggestion_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suggestions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tool_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tool_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.top_prompts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trained_loras ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usage_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_comparison_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_connected_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_gamma_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_images_base64_backup ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_late_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_scheduled_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_streaks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_video_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_xp ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vsl_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.waitlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xp_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.youtube_script_projects ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view public activity" ON public.activity_feed
  AS PERMISSIVE FOR SELECT TO authenticated
  USING ((is_public = true));

CREATE POLICY "Users can view own private activity" ON public.activity_feed
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Admins can manage badges" ON public.badges
  AS PERMISSIVE FOR ALL TO public
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Anyone can view non-secret badges" ON public.badges
  AS PERMISSIVE FOR SELECT TO public
  USING ((is_secret = false));

CREATE POLICY "Users with badge can view secret badges" ON public.badges
  AS PERMISSIVE FOR SELECT TO public
  USING (((is_secret = true) AND (EXISTS ( SELECT 1
   FROM user_badges
  WHERE ((user_badges.badge_id = badges.id) AND (user_badges.user_id = auth.uid()))))));

CREATE POLICY "Users can create responses for their brand voices" ON public.brand_voice_responses
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((EXISTS ( SELECT 1
   FROM brand_voices
  WHERE ((brand_voices.id = brand_voice_responses.brand_voice_id) AND (brand_voices.user_id = auth.uid())))));

CREATE POLICY "Users can delete responses for their brand voices" ON public.brand_voice_responses
  AS PERMISSIVE FOR DELETE TO public
  USING ((EXISTS ( SELECT 1
   FROM brand_voices
  WHERE ((brand_voices.id = brand_voice_responses.brand_voice_id) AND (brand_voices.user_id = auth.uid())))));

CREATE POLICY "Users can update responses for their brand voices" ON public.brand_voice_responses
  AS PERMISSIVE FOR UPDATE TO public
  USING ((EXISTS ( SELECT 1
   FROM brand_voices
  WHERE ((brand_voices.id = brand_voice_responses.brand_voice_id) AND (brand_voices.user_id = auth.uid())))));

CREATE POLICY "Users can view responses for their brand voices" ON public.brand_voice_responses
  AS PERMISSIVE FOR SELECT TO public
  USING ((EXISTS ( SELECT 1
   FROM brand_voices
  WHERE ((brand_voices.id = brand_voice_responses.brand_voice_id) AND (brand_voices.user_id = auth.uid())))));

CREATE POLICY "Users can create their own brand voices" ON public.brand_voices
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can delete their own brand voices" ON public.brand_voices
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can update their own brand voices" ON public.brand_voices
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view their own brand voices" ON public.brand_voices
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can create emails in their campaigns" ON public.campaign_emails
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((EXISTS ( SELECT 1
   FROM campaigns
  WHERE ((campaigns.id = campaign_emails.campaign_id) AND (campaigns.user_id = auth.uid())))));

CREATE POLICY "Users can delete emails from their campaigns" ON public.campaign_emails
  AS PERMISSIVE FOR DELETE TO public
  USING ((EXISTS ( SELECT 1
   FROM campaigns
  WHERE ((campaigns.id = campaign_emails.campaign_id) AND (campaigns.user_id = auth.uid())))));

CREATE POLICY "Users can update emails in their campaigns" ON public.campaign_emails
  AS PERMISSIVE FOR UPDATE TO public
  USING ((EXISTS ( SELECT 1
   FROM campaigns
  WHERE ((campaigns.id = campaign_emails.campaign_id) AND (campaigns.user_id = auth.uid())))));

CREATE POLICY "Users can view emails from their campaigns" ON public.campaign_emails
  AS PERMISSIVE FOR SELECT TO public
  USING ((EXISTS ( SELECT 1
   FROM campaigns
  WHERE ((campaigns.id = campaign_emails.campaign_id) AND (campaigns.user_id = auth.uid())))));

CREATE POLICY "Users can create their own campaigns" ON public.campaigns
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can delete their own campaigns" ON public.campaigns
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can update their own campaigns" ON public.campaigns
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view their own campaigns" ON public.campaigns
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can insert own progress" ON public.challenge_progress
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can update own progress" ON public.challenge_progress
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view own progress" ON public.challenge_progress
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Admins can manage challenges" ON public.challenges
  AS PERMISSIVE FOR ALL TO public
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Authenticated can view active challenges" ON public.challenges
  AS PERMISSIVE FOR SELECT TO authenticated
  USING ((is_active = true));

CREATE POLICY "Users can insert own chat jobs" ON public.chat_jobs
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can update own chat jobs" ON public.chat_jobs
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view own chat jobs" ON public.chat_jobs
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can create their own memories" ON public.chat_memory
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can delete their own memories" ON public.chat_memory
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view their own memories" ON public.chat_memory
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Anyone can view shared coloring books by slug" ON public.coloring_book_projects
  AS PERMISSIVE FOR SELECT TO public
  USING (((share_slug IS NOT NULL) AND (is_public = true)));

CREATE POLICY "Users can create their own coloring book projects" ON public.coloring_book_projects
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can delete their own coloring book projects" ON public.coloring_book_projects
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can update their own coloring book projects" ON public.coloring_book_projects
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view their own coloring book projects" ON public.coloring_book_projects
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Beast users can view community libraries" ON public.community_libraries
  AS PERMISSIVE FOR SELECT TO public
  USING (has_role(auth.uid(), 'beast'::app_role));

CREATE POLICY "Users can share their own packs" ON public.community_libraries
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK (((auth.uid() = shared_by) AND has_role(auth.uid(), 'beast'::app_role) AND (EXISTS ( SELECT 1
   FROM image_packs
  WHERE ((image_packs.id = community_libraries.pack_id) AND (image_packs.user_id = auth.uid()) AND (image_packs.is_published = true))))));

CREATE POLICY "Users can unshare their own packs" ON public.community_libraries
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = shared_by));

CREATE POLICY "Anyone can view posts" ON public.community_posts
  AS PERMISSIVE FOR SELECT TO public
  USING (true);

CREATE POLICY "Authenticated users can create posts" ON public.community_posts
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can delete own posts" ON public.community_posts
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can update own posts" ON public.community_posts
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view analysis from their competitors" ON public.competitor_email_analysis
  AS PERMISSIVE FOR SELECT TO public
  USING ((EXISTS ( SELECT 1
   FROM (competitor_emails
     JOIN competitors ON ((competitors.id = competitor_emails.competitor_id)))
  WHERE ((competitor_emails.id = competitor_email_analysis.email_id) AND (competitors.user_id = auth.uid())))));

CREATE POLICY "Users can delete emails from their competitors" ON public.competitor_emails
  AS PERMISSIVE FOR DELETE TO public
  USING ((EXISTS ( SELECT 1
   FROM competitors
  WHERE ((competitors.id = competitor_emails.competitor_id) AND (competitors.user_id = auth.uid())))));

CREATE POLICY "Users can view emails from their competitors" ON public.competitor_emails
  AS PERMISSIVE FOR SELECT TO public
  USING ((EXISTS ( SELECT 1
   FROM competitors
  WHERE ((competitors.id = competitor_emails.competitor_id) AND (competitors.user_id = auth.uid())))));

CREATE POLICY "Users can delete funnel pages for their competitors" ON public.competitor_funnel_pages
  AS PERMISSIVE FOR DELETE TO public
  USING ((EXISTS ( SELECT 1
   FROM competitors
  WHERE ((competitors.id = competitor_funnel_pages.competitor_id) AND (competitors.user_id = auth.uid())))));

CREATE POLICY "Users can insert funnel pages for their competitors" ON public.competitor_funnel_pages
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((EXISTS ( SELECT 1
   FROM competitors
  WHERE ((competitors.id = competitor_funnel_pages.competitor_id) AND (competitors.user_id = auth.uid())))));

CREATE POLICY "Users can update funnel pages for their competitors" ON public.competitor_funnel_pages
  AS PERMISSIVE FOR UPDATE TO public
  USING ((EXISTS ( SELECT 1
   FROM competitors
  WHERE ((competitors.id = competitor_funnel_pages.competitor_id) AND (competitors.user_id = auth.uid())))));

CREATE POLICY "Users can view funnel pages from their competitors" ON public.competitor_funnel_pages
  AS PERMISSIVE FOR SELECT TO public
  USING ((EXISTS ( SELECT 1
   FROM competitors
  WHERE ((competitors.id = competitor_funnel_pages.competitor_id) AND (competitors.user_id = auth.uid())))));

CREATE POLICY "Users can view optin page analysis from their competitors" ON public.competitor_optin_page_analysis
  AS PERMISSIVE FOR SELECT TO public
  USING ((EXISTS ( SELECT 1
   FROM competitors c
  WHERE ((c.id = competitor_optin_page_analysis.competitor_id) AND (c.user_id = auth.uid())))));

CREATE POLICY "Users can create their own competitors" ON public.competitors
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can delete their own competitors" ON public.competitors
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can update their own competitors" ON public.competitors
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view their own competitors" ON public.competitors
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can delete own calendar projects" ON public.content_calendar_projects
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can insert own calendar projects" ON public.content_calendar_projects
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can update own calendar projects" ON public.content_calendar_projects
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view own calendar projects" ON public.content_calendar_projects
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can create their own calendars" ON public.content_calendars
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can delete their own calendars" ON public.content_calendars
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can update their own calendars" ON public.content_calendars
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view their own calendars" ON public.content_calendars
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can create their own conversations" ON public.conversations
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can delete their own conversations" ON public.conversations
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can update their own conversations" ON public.conversations
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view their own conversations" ON public.conversations
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can create their own categories" ON public.custom_categories
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can delete their own categories" ON public.custom_categories
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can update their own categories" ON public.custom_categories
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id))
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can view their own categories" ON public.custom_categories
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can delete own messages" ON public.direct_messages
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = sender_id));

CREATE POLICY "Users can send messages" ON public.direct_messages
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = sender_id));

CREATE POLICY "Users can update own messages" ON public.direct_messages
  AS PERMISSIVE FOR UPDATE TO public
  USING ((EXISTS ( SELECT 1
   FROM dm_conversations
  WHERE ((dm_conversations.id = direct_messages.conversation_id) AND ((dm_conversations.participant_1 = auth.uid()) OR (dm_conversations.participant_2 = auth.uid()))))));

CREATE POLICY "Users can view messages in own conversations" ON public.direct_messages
  AS PERMISSIVE FOR SELECT TO public
  USING ((EXISTS ( SELECT 1
   FROM dm_conversations
  WHERE ((dm_conversations.id = direct_messages.conversation_id) AND ((dm_conversations.participant_1 = auth.uid()) OR (dm_conversations.participant_2 = auth.uid()))))));

CREATE POLICY "Users can create conversations" ON public.dm_conversations
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK (((auth.uid() = participant_1) OR (auth.uid() = participant_2)));

CREATE POLICY "Users can view own conversations" ON public.dm_conversations
  AS PERMISSIVE FOR SELECT TO public
  USING (((auth.uid() = participant_1) OR (auth.uid() = participant_2)));

CREATE POLICY "Anyone can view public ebooks" ON public.ebook_projects
  AS PERMISSIVE FOR SELECT TO public
  USING ((is_public = true));

CREATE POLICY "Anyone can view shared ebooks by slug" ON public.ebook_projects
  AS PERMISSIVE FOR SELECT TO public
  USING (((share_slug IS NOT NULL) AND (is_public = true)));

CREATE POLICY "Users can create their own ebooks" ON public.ebook_projects
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can delete their own ebooks" ON public.ebook_projects
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can update their own ebooks" ON public.ebook_projects
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view their own ebooks" ON public.ebook_projects
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view comparisons of their own emails" ON public.email_comparisons
  AS PERMISSIVE FOR SELECT TO public
  USING ((EXISTS ( SELECT 1
   FROM my_emails
  WHERE ((my_emails.id = email_comparisons.my_email_id) AND (my_emails.user_id = auth.uid())))));

CREATE POLICY "Users can create their own email projects" ON public.email_projects
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can delete their own email projects" ON public.email_projects
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can update their own email projects" ON public.email_projects
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view their own email projects" ON public.email_projects
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can create their own sequences" ON public.email_sequences
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can delete their own sequences" ON public.email_sequences
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can update their own sequences" ON public.email_sequences
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view their own sequences" ON public.email_sequences
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Owners can delete submissions" ON public.form_submissions
  AS PERMISSIVE FOR DELETE TO authenticated
  USING ((landing_page_id IN ( SELECT landing_page_projects.id
   FROM landing_page_projects
  WHERE (landing_page_projects.user_id = auth.uid()))));

CREATE POLICY "Public can submit to published landing pages" ON public.form_submissions
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((EXISTS ( SELECT 1
   FROM landing_page_projects lp
  WHERE ((lp.id = form_submissions.landing_page_id) AND (lp.is_published = true)))));

CREATE POLICY "Users can view submissions for their landing pages" ON public.form_submissions
  AS PERMISSIVE FOR SELECT TO public
  USING ((landing_page_id IN ( SELECT landing_page_projects.id
   FROM landing_page_projects
  WHERE (landing_page_projects.user_id = auth.uid()))));

CREATE POLICY "Admins can manage categories" ON public.forum_categories
  AS PERMISSIVE FOR ALL TO public
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Anyone can view active categories" ON public.forum_categories
  AS PERMISSIVE FOR SELECT TO public
  USING ((is_active = true));

CREATE POLICY "Anyone can view replies" ON public.forum_replies
  AS PERMISSIVE FOR SELECT TO public
  USING (true);

CREATE POLICY "Authenticated users can create replies" ON public.forum_replies
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can delete own replies" ON public.forum_replies
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can update own replies" ON public.forum_replies
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Admins can manage threads" ON public.forum_threads
  AS PERMISSIVE FOR ALL TO public
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Anyone can view threads" ON public.forum_threads
  AS PERMISSIVE FOR SELECT TO public
  USING (true);

CREATE POLICY "Authenticated users can create threads" ON public.forum_threads
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can delete own threads" ON public.forum_threads
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can update own threads" ON public.forum_threads
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Anyone can view votes" ON public.forum_votes
  AS PERMISSIVE FOR SELECT TO public
  USING (true);

CREATE POLICY "Users can manage own votes" ON public.forum_votes
  AS PERMISSIVE FOR ALL TO public
  USING ((auth.uid() = user_id))
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Anyone can view frameworks" ON public.frameworks
  AS PERMISSIVE FOR SELECT TO public
  USING (true);

CREATE POLICY "Users can create their own blueprint projects" ON public.funnel_blueprint_projects
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can delete their own blueprint projects" ON public.funnel_blueprint_projects
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can update their own blueprint projects" ON public.funnel_blueprint_projects
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view their own blueprint projects" ON public.funnel_blueprint_projects
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can create sections for their blueprint projects" ON public.funnel_blueprint_sections
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((EXISTS ( SELECT 1
   FROM funnel_blueprint_projects
  WHERE ((funnel_blueprint_projects.id = funnel_blueprint_sections.project_id) AND (funnel_blueprint_projects.user_id = auth.uid())))));

CREATE POLICY "Users can delete sections of their blueprint projects" ON public.funnel_blueprint_sections
  AS PERMISSIVE FOR DELETE TO public
  USING ((EXISTS ( SELECT 1
   FROM funnel_blueprint_projects
  WHERE ((funnel_blueprint_projects.id = funnel_blueprint_sections.project_id) AND (funnel_blueprint_projects.user_id = auth.uid())))));

CREATE POLICY "Users can update sections of their blueprint projects" ON public.funnel_blueprint_sections
  AS PERMISSIVE FOR UPDATE TO public
  USING ((EXISTS ( SELECT 1
   FROM funnel_blueprint_projects
  WHERE ((funnel_blueprint_projects.id = funnel_blueprint_sections.project_id) AND (funnel_blueprint_projects.user_id = auth.uid())))));

CREATE POLICY "Users can view sections of their blueprint projects" ON public.funnel_blueprint_sections
  AS PERMISSIVE FOR SELECT TO public
  USING ((EXISTS ( SELECT 1
   FROM funnel_blueprint_projects
  WHERE ((funnel_blueprint_projects.id = funnel_blueprint_sections.project_id) AND (funnel_blueprint_projects.user_id = auth.uid())))));

CREATE POLICY "Users can insert their own generations" ON public.gamma_generations
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can view their own generations" ON public.gamma_generations
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view their own sync logs" ON public.ghl_sync_logs
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can create their own hire postings" ON public.hire_postings
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can delete their own hire postings" ON public.hire_postings
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can update their own hire postings" ON public.hire_postings
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view their own hire postings" ON public.hire_postings
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Beast users can view published packs" ON public.image_packs
  AS PERMISSIVE FOR SELECT TO public
  USING (((is_published = true) AND has_role(auth.uid(), 'beast'::app_role)));

CREATE POLICY "Users can create their own packs" ON public.image_packs
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK (((auth.uid() = user_id) AND has_role(auth.uid(), 'beast'::app_role)));

CREATE POLICY "Users can delete their own packs" ON public.image_packs
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can update their own packs" ON public.image_packs
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view their own packs" ON public.image_packs
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can delete tags for their images" ON public.image_tags
  AS PERMISSIVE FOR DELETE TO public
  USING ((EXISTS ( SELECT 1
   FROM user_images
  WHERE ((user_images.id = image_tags.image_id) AND (user_images.user_id = auth.uid())))));

CREATE POLICY "Users can insert tags for their images" ON public.image_tags
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((EXISTS ( SELECT 1
   FROM user_images
  WHERE ((user_images.id = image_tags.image_id) AND (user_images.user_id = auth.uid())))));

CREATE POLICY "Users can view tags for their images" ON public.image_tags
  AS PERMISSIVE FOR SELECT TO public
  USING ((EXISTS ( SELECT 1
   FROM user_images
  WHERE ((user_images.id = image_tags.image_id) AND (user_images.user_id = auth.uid())))));

CREATE POLICY "Users can view their own tracking" ON public.improvement_tracking
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Admins can view all usage" ON public.invite_code_usage
  AS PERMISSIVE FOR SELECT TO public
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users can view their own usage" ON public.invite_code_usage
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Admins and elite members can create elite codes" ON public.invite_codes
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK (((auth.uid() = created_by) AND (membership_tier = 'elite'::text) AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'elite_member'::app_role))));

CREATE POLICY "Admins can create invite codes" ON public.invite_codes
  AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update invite codes" ON public.invite_codes
  AS PERMISSIVE FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can view all invite codes" ON public.invite_codes
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users can create basic codes if they have invites" ON public.invite_codes
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK (((auth.uid() = created_by) AND (membership_tier = 'basic'::text) AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'elite_member'::app_role) OR (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.available_invites > 0)))))));

CREATE POLICY "Users can view their own invite codes" ON public.invite_codes
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = created_by));

CREATE POLICY "Admins can update invite requests" ON public.invite_requests
  AS PERMISSIVE FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can view all invite requests" ON public.invite_requests
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users can create invite requests" ON public.invite_requests
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can view their own invite requests" ON public.invite_requests
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can delete chunks from their KBs" ON public.knowledge_base_chunks
  AS PERMISSIVE FOR DELETE TO authenticated
  USING ((EXISTS ( SELECT 1
   FROM knowledge_bases kb
  WHERE ((kb.id = knowledge_base_chunks.kb_id) AND (kb.user_id = auth.uid())))));

CREATE POLICY "Users can insert chunks into their KBs" ON public.knowledge_base_chunks
  AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK ((EXISTS ( SELECT 1
   FROM knowledge_bases kb
  WHERE ((kb.id = knowledge_base_chunks.kb_id) AND (kb.user_id = auth.uid())))));

CREATE POLICY "Users can view chunks from shared workspace KBs" ON public.knowledge_base_chunks
  AS PERMISSIVE FOR SELECT TO authenticated
  USING ((EXISTS ( SELECT 1
   FROM knowledge_bases kb
  WHERE ((kb.id = knowledge_base_chunks.kb_id) AND (kb.is_shared = true) AND (kb.workspace_id IN ( SELECT workspace_members.workspace_id
           FROM workspace_members
          WHERE (workspace_members.user_id = auth.uid())))))));

CREATE POLICY "Users can view chunks from their KBs" ON public.knowledge_base_chunks
  AS PERMISSIVE FOR SELECT TO authenticated
  USING ((EXISTS ( SELECT 1
   FROM knowledge_bases kb
  WHERE ((kb.id = knowledge_base_chunks.kb_id) AND (kb.user_id = auth.uid())))));

CREATE POLICY "Users can delete documents from their KBs" ON public.knowledge_base_documents
  AS PERMISSIVE FOR DELETE TO authenticated
  USING ((EXISTS ( SELECT 1
   FROM knowledge_bases kb
  WHERE ((kb.id = knowledge_base_documents.kb_id) AND (kb.user_id = auth.uid())))));

CREATE POLICY "Users can insert documents into their KBs" ON public.knowledge_base_documents
  AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK ((EXISTS ( SELECT 1
   FROM knowledge_bases kb
  WHERE ((kb.id = knowledge_base_documents.kb_id) AND (kb.user_id = auth.uid())))));

CREATE POLICY "Users can update documents in their KBs" ON public.knowledge_base_documents
  AS PERMISSIVE FOR UPDATE TO authenticated
  USING ((EXISTS ( SELECT 1
   FROM knowledge_bases kb
  WHERE ((kb.id = knowledge_base_documents.kb_id) AND (kb.user_id = auth.uid())))));

CREATE POLICY "Users can view documents from shared workspace KBs" ON public.knowledge_base_documents
  AS PERMISSIVE FOR SELECT TO authenticated
  USING ((EXISTS ( SELECT 1
   FROM knowledge_bases kb
  WHERE ((kb.id = knowledge_base_documents.kb_id) AND (kb.is_shared = true) AND (kb.workspace_id IN ( SELECT workspace_members.workspace_id
           FROM workspace_members
          WHERE (workspace_members.user_id = auth.uid())))))));

CREATE POLICY "Users can view documents from their KBs" ON public.knowledge_base_documents
  AS PERMISSIVE FOR SELECT TO authenticated
  USING ((EXISTS ( SELECT 1
   FROM knowledge_bases kb
  WHERE ((kb.id = knowledge_base_documents.kb_id) AND (kb.user_id = auth.uid())))));

CREATE POLICY "Users can create their own knowledge bases" ON public.knowledge_bases
  AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can delete their own knowledge bases" ON public.knowledge_bases
  AS PERMISSIVE FOR DELETE TO authenticated
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can update their own knowledge bases" ON public.knowledge_bases
  AS PERMISSIVE FOR UPDATE TO authenticated
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view shared workspace knowledge bases" ON public.knowledge_bases
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (((is_shared = true) AND (workspace_id IN ( SELECT workspace_members.workspace_id
   FROM workspace_members
  WHERE (workspace_members.user_id = auth.uid())))));

CREATE POLICY "Users can view their own knowledge bases" ON public.knowledge_bases
  AS PERMISSIVE FOR SELECT TO authenticated
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view landing page analysis from their competitors" ON public.landing_page_analysis
  AS PERMISSIVE FOR SELECT TO public
  USING ((EXISTS ( SELECT 1
   FROM (competitor_emails ce
     JOIN competitors c ON ((c.id = ce.competitor_id)))
  WHERE ((ce.id = landing_page_analysis.email_id) AND (c.user_id = auth.uid())))));

CREATE POLICY "Users can delete their own domains" ON public.landing_page_domains
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can insert their own domains" ON public.landing_page_domains
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can update their own domains" ON public.landing_page_domains
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view their own domains" ON public.landing_page_domains
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can delete their own landing page projects" ON public.landing_page_projects
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can insert their own landing page projects" ON public.landing_page_projects
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can update their own landing page projects" ON public.landing_page_projects
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view their own landing page projects" ON public.landing_page_projects
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can create own lead magnets" ON public.lead_magnet_projects
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can delete own lead magnets" ON public.lead_magnet_projects
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can update own lead magnets" ON public.lead_magnet_projects
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view own lead magnets" ON public.lead_magnet_projects
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can create messages in their conversations" ON public.messages
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((EXISTS ( SELECT 1
   FROM conversations
  WHERE ((conversations.id = messages.conversation_id) AND (conversations.user_id = auth.uid())))));

CREATE POLICY "Users can view messages in their conversations" ON public.messages
  AS PERMISSIVE FOR SELECT TO public
  USING ((EXISTS ( SELECT 1
   FROM conversations
  WHERE ((conversations.id = messages.conversation_id) AND (conversations.user_id = auth.uid())))));

CREATE POLICY "Admins can delete styles" ON public.morph_styles
  AS PERMISSIVE FOR DELETE TO public
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can insert styles" ON public.morph_styles
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update styles" ON public.morph_styles
  AS PERMISSIVE FOR UPDATE TO public
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can view all styles" ON public.morph_styles
  AS PERMISSIVE FOR SELECT TO public
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Authenticated can view active styles" ON public.morph_styles
  AS PERMISSIVE FOR SELECT TO authenticated
  USING ((is_active = true));

CREATE POLICY "Users can delete their own music tracks" ON public.music_tracks
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can insert their own music tracks" ON public.music_tracks
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can view their own music tracks" ON public.music_tracks
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view analysis of their own emails" ON public.my_email_analysis
  AS PERMISSIVE FOR SELECT TO public
  USING ((EXISTS ( SELECT 1
   FROM my_emails
  WHERE ((my_emails.id = my_email_analysis.my_email_id) AND (my_emails.user_id = auth.uid())))));

CREATE POLICY "Users can delete their own emails" ON public.my_emails
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can insert their own emails" ON public.my_emails
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can update their own emails" ON public.my_emails
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view their own emails" ON public.my_emails
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can create their own newsletter projects" ON public.newsletter_projects
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can delete their own newsletter projects" ON public.newsletter_projects
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can update their own newsletter projects" ON public.newsletter_projects
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view their own newsletter projects" ON public.newsletter_projects
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can update their own notifications" ON public.notifications
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view their own notifications" ON public.notifications
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view offer_emails from their competitors" ON public.offer_emails
  AS PERMISSIVE FOR SELECT TO public
  USING ((EXISTS ( SELECT 1
   FROM (offers o
     JOIN competitors c ON ((c.id = o.competitor_id)))
  WHERE ((o.id = offer_emails.offer_id) AND (c.user_id = auth.uid())))));

CREATE POLICY "Users can create offers for their competitors" ON public.offers
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((EXISTS ( SELECT 1
   FROM competitors
  WHERE ((competitors.id = offers.competitor_id) AND (competitors.user_id = auth.uid())))));

CREATE POLICY "Users can update offers for their competitors" ON public.offers
  AS PERMISSIVE FOR UPDATE TO public
  USING ((EXISTS ( SELECT 1
   FROM competitors
  WHERE ((competitors.id = offers.competitor_id) AND (competitors.user_id = auth.uid())))));

CREATE POLICY "Users can view offers from their competitors" ON public.offers
  AS PERMISSIVE FOR SELECT TO public
  USING ((EXISTS ( SELECT 1
   FROM competitors
  WHERE ((competitors.id = offers.competitor_id) AND (competitors.user_id = auth.uid())))));

CREATE POLICY "Deny anon access" ON public.old_users
  AS PERMISSIVE FOR SELECT TO anon
  USING (false);

CREATE POLICY "Deny authenticated access" ON public.old_users
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (false);

CREATE POLICY "Users can manage items in their packs" ON public.pack_items
  AS PERMISSIVE FOR ALL TO public
  USING ((EXISTS ( SELECT 1
   FROM image_packs
  WHERE ((image_packs.id = pack_items.pack_id) AND (image_packs.user_id = auth.uid())))));

CREATE POLICY "Users can view items in published packs" ON public.pack_items
  AS PERMISSIVE FOR SELECT TO public
  USING (((EXISTS ( SELECT 1
   FROM image_packs
  WHERE ((image_packs.id = pack_items.pack_id) AND (image_packs.is_published = true)))) AND has_role(auth.uid(), 'beast'::app_role)));

CREATE POLICY "Users can view items in their packs" ON public.pack_items
  AS PERMISSIVE FOR SELECT TO public
  USING ((EXISTS ( SELECT 1
   FROM image_packs
  WHERE ((image_packs.id = pack_items.pack_id) AND (image_packs.user_id = auth.uid())))));

CREATE POLICY "Deny anon access to reset tokens" ON public.password_reset_tokens
  AS PERMISSIVE FOR ALL TO anon
  USING (false)
  WITH CHECK (false);

CREATE POLICY "Deny authenticated access to reset tokens" ON public.password_reset_tokens
  AS PERMISSIVE FOR ALL TO authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY "Users can delete own music jobs" ON public.pending_music_jobs
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can insert own music jobs" ON public.pending_music_jobs
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can update own music jobs" ON public.pending_music_jobs
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view own music jobs" ON public.pending_music_jobs
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Service role can manage all pending jobs" ON public.pending_video_jobs
  AS PERMISSIVE FOR ALL TO public
  USING (((auth.jwt() ->> 'role'::text) = 'service_role'::text));

CREATE POLICY "Users can create their own pending jobs" ON public.pending_video_jobs
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can delete their own pending jobs" ON public.pending_video_jobs
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can update their own pending jobs" ON public.pending_video_jobs
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view their own pending jobs" ON public.pending_video_jobs
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can delete own persona projects" ON public.persona_projects
  AS PERMISSIVE FOR DELETE TO authenticated
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can insert own persona projects" ON public.persona_projects
  AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can view own persona projects" ON public.persona_projects
  AS PERMISSIVE FOR SELECT TO authenticated
  USING ((auth.uid() = user_id));

CREATE POLICY "Anyone can view post comments" ON public.post_comments
  AS PERMISSIVE FOR SELECT TO public
  USING (true);

CREATE POLICY "Authenticated users can create comments" ON public.post_comments
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can delete own comments" ON public.post_comments
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can update own comments" ON public.post_comments
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Anyone can view reactions" ON public.post_reactions
  AS PERMISSIVE FOR SELECT TO public
  USING (true);

CREATE POLICY "Users can manage own reactions" ON public.post_reactions
  AS PERMISSIVE FOR ALL TO public
  USING ((auth.uid() = user_id))
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Admins can view all profiles" ON public.profiles
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users can insert their own profile" ON public.profiles
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = id));

CREATE POLICY "Users can update their own profile" ON public.profiles
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = id));

CREATE POLICY "Users can view only their own profile" ON public.profiles
  AS PERMISSIVE FOR SELECT TO authenticated
  USING ((auth.uid() = id));

CREATE POLICY "Anyone can view prompt comments" ON public.prompt_comments
  AS PERMISSIVE FOR SELECT TO public
  USING (true);

CREATE POLICY "Authenticated users can create prompt comments" ON public.prompt_comments
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can delete own prompt comments" ON public.prompt_comments
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can update own prompt comments" ON public.prompt_comments
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Anyone can view ratings" ON public.prompt_ratings
  AS PERMISSIVE FOR SELECT TO public
  USING (true);

CREATE POLICY "Users can insert their own ratings" ON public.prompt_ratings
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can update their own ratings" ON public.prompt_ratings
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id))
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Anyone can view shared prompts" ON public.prompts
  AS PERMISSIVE FOR SELECT TO anon, authenticated
  USING ((share_slug IS NOT NULL));

CREATE POLICY "Elite members can view public prompts" ON public.prompts
  AS PERMISSIVE FOR SELECT TO public
  USING (((is_public = true) AND (has_role(auth.uid(), 'elite_member'::app_role) OR has_role(auth.uid(), 'admin'::app_role))));

CREATE POLICY "Users can delete their own prompts" ON public.prompts
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can insert their own prompts" ON public.prompts
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can update their own prompts" ON public.prompts
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id))
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can view their own prompts" ON public.prompts
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view recommendations for their emails" ON public.recommendations_given
  AS PERMISSIVE FOR SELECT TO public
  USING ((EXISTS ( SELECT 1
   FROM my_emails
  WHERE ((my_emails.id = recommendations_given.my_email_id) AND (my_emails.user_id = auth.uid())))));

CREATE POLICY "Users can create their own remembered messages" ON public.remembered_messages
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can delete their own remembered messages" ON public.remembered_messages
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view their own remembered messages" ON public.remembered_messages
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can create their own scraper projects" ON public.scraper_projects
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can delete their own scraper projects" ON public.scraper_projects
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can update their own scraper projects" ON public.scraper_projects
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view their own scraper projects" ON public.scraper_projects
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can create sequence emails" ON public.sequence_emails
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((EXISTS ( SELECT 1
   FROM email_sequences
  WHERE ((email_sequences.id = sequence_emails.sequence_id) AND (email_sequences.user_id = auth.uid())))));

CREATE POLICY "Users can delete sequence emails" ON public.sequence_emails
  AS PERMISSIVE FOR DELETE TO public
  USING ((EXISTS ( SELECT 1
   FROM email_sequences
  WHERE ((email_sequences.id = sequence_emails.sequence_id) AND (email_sequences.user_id = auth.uid())))));

CREATE POLICY "Users can update sequence emails" ON public.sequence_emails
  AS PERMISSIVE FOR UPDATE TO public
  USING ((EXISTS ( SELECT 1
   FROM email_sequences
  WHERE ((email_sequences.id = sequence_emails.sequence_id) AND (email_sequences.user_id = auth.uid())))));

CREATE POLICY "Users can view sequence emails" ON public.sequence_emails
  AS PERMISSIVE FOR SELECT TO public
  USING ((EXISTS ( SELECT 1
   FROM email_sequences
  WHERE ((email_sequences.id = sequence_emails.sequence_id) AND (email_sequences.user_id = auth.uid())))));

CREATE POLICY "Admins can create comments on any suggestion" ON public.suggestion_comments
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK (((EXISTS ( SELECT 1
   FROM user_roles
  WHERE ((user_roles.user_id = auth.uid()) AND (user_roles.role = 'admin'::app_role)))) AND (auth.uid() = user_id)));

CREATE POLICY "Admins can view all comments" ON public.suggestion_comments
  AS PERMISSIVE FOR SELECT TO public
  USING ((EXISTS ( SELECT 1
   FROM user_roles
  WHERE ((user_roles.user_id = auth.uid()) AND (user_roles.role = 'admin'::app_role)))));

CREATE POLICY "Users can create comments on their suggestions" ON public.suggestion_comments
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK (((EXISTS ( SELECT 1
   FROM suggestions
  WHERE ((suggestions.id = suggestion_comments.suggestion_id) AND (suggestions.user_id = auth.uid())))) AND (auth.uid() = user_id)));

CREATE POLICY "Users can view comments on their suggestions" ON public.suggestion_comments
  AS PERMISSIVE FOR SELECT TO public
  USING ((EXISTS ( SELECT 1
   FROM suggestions
  WHERE ((suggestions.id = suggestion_comments.suggestion_id) AND (suggestions.user_id = auth.uid())))));

CREATE POLICY "Admins can delete suggestions" ON public.suggestions
  AS PERMISSIVE FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update suggestions" ON public.suggestions
  AS PERMISSIVE FOR UPDATE TO public
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can view all suggestions" ON public.suggestions
  AS PERMISSIVE FOR SELECT TO public
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users can create suggestions" ON public.suggestions
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can view their own suggestions" ON public.suggestions
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can manage own tool conversations" ON public.tool_conversations
  AS PERMISSIVE FOR ALL TO public
  USING ((auth.uid() = user_id))
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can manage own tool messages" ON public.tool_messages
  AS PERMISSIVE FOR ALL TO public
  USING ((conversation_id IN ( SELECT tool_conversations.id
   FROM tool_conversations
  WHERE (tool_conversations.user_id = auth.uid()))))
  WITH CHECK ((conversation_id IN ( SELECT tool_conversations.id
   FROM tool_conversations
  WHERE (tool_conversations.user_id = auth.uid()))));

CREATE POLICY "Admins can delete tools" ON public.tools
  AS PERMISSIVE FOR DELETE TO public
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can insert tools" ON public.tools
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update tools" ON public.tools
  AS PERMISSIVE FOR UPDATE TO public
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Authenticated users can view active tools" ON public.tools
  AS PERMISSIVE FOR SELECT TO authenticated
  USING ((is_active = true));

CREATE POLICY "Anyone can view top prompts" ON public.top_prompts
  AS PERMISSIVE FOR SELECT TO public
  USING (true);

CREATE POLICY "Only admins can delete top prompts" ON public.top_prompts
  AS PERMISSIVE FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Only admins can insert top prompts" ON public.top_prompts
  AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Only admins can update top prompts" ON public.top_prompts
  AS PERMISSIVE FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users can create their own LoRAs" ON public.trained_loras
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can delete their own LoRAs" ON public.trained_loras
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can update their own LoRAs" ON public.trained_loras
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view their own LoRAs" ON public.trained_loras
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Admins can view all usage logs" ON public.usage_logs
  AS PERMISSIVE FOR SELECT TO public
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users can delete own usage logs" ON public.usage_logs
  AS PERMISSIVE FOR DELETE TO authenticated
  USING ((user_id = auth.uid()));

CREATE POLICY "Users can view their own usage logs" ON public.usage_logs
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Authenticated users can view user badges" ON public.user_badges
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "Users can delete their own settings" ON public.user_comparison_settings
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can insert their own settings" ON public.user_comparison_settings
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can update their own settings" ON public.user_comparison_settings
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view their own settings" ON public.user_comparison_settings
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can delete own connected accounts" ON public.user_connected_accounts
  AS PERMISSIVE FOR DELETE TO authenticated
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can insert own connected accounts" ON public.user_connected_accounts
  AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can view own connected accounts" ON public.user_connected_accounts
  AS PERMISSIVE FOR SELECT TO authenticated
  USING ((auth.uid() = user_id));

CREATE POLICY "Anyone can view follows" ON public.user_follows
  AS PERMISSIVE FOR SELECT TO public
  USING (true);

CREATE POLICY "Users can manage own follows" ON public.user_follows
  AS PERMISSIVE FOR ALL TO public
  USING ((auth.uid() = follower_id))
  WITH CHECK ((auth.uid() = follower_id));

CREATE POLICY "Users can insert their own plan" ON public.user_gamma_plans
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can update their own plan" ON public.user_gamma_plans
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view their own plan" ON public.user_gamma_plans
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can create their own goals" ON public.user_goals
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can delete their own goals" ON public.user_goals
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can update their own goals" ON public.user_goals
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view their own goals" ON public.user_goals
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Anyone can view shared photos by slug" ON public.user_images
  AS PERMISSIVE FOR SELECT TO anon, authenticated
  USING ((share_slug IS NOT NULL));

CREATE POLICY "Users can delete their own images" ON public.user_images
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can insert their own images" ON public.user_images
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK (((auth.uid() = user_id) AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'elite_member'::app_role) OR has_role(auth.uid(), 'beast'::app_role))));

CREATE POLICY "Users can update their own images" ON public.user_images
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view their own images" ON public.user_images
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Admins only - delete" ON public.user_images_base64_backup
  AS PERMISSIVE FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins only - insert" ON public.user_images_base64_backup
  AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins only - select" ON public.user_images_base64_backup
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins only - update" ON public.user_images_base64_backup
  AS PERMISSIVE FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users can delete their own integrations" ON public.user_integrations
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can insert their own integrations" ON public.user_integrations
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can update their own integrations" ON public.user_integrations
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id))
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can view only their own integrations" ON public.user_integrations
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can insert their own Late profile" ON public.user_late_profiles
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can update their own Late profile" ON public.user_late_profiles
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view their own Late profile" ON public.user_late_profiles
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Admins can delete roles" ON public.user_roles
  AS PERMISSIVE FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can insert roles" ON public.user_roles
  AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can view all roles" ON public.user_roles
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users can view their own roles" ON public.user_roles
  AS PERMISSIVE FOR SELECT TO authenticated
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can delete own scheduled posts" ON public.user_scheduled_posts
  AS PERMISSIVE FOR DELETE TO authenticated
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can insert own scheduled posts" ON public.user_scheduled_posts
  AS PERMISSIVE FOR INSERT TO authenticated
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can view own scheduled posts" ON public.user_scheduled_posts
  AS PERMISSIVE FOR SELECT TO authenticated
  USING ((auth.uid() = user_id));

CREATE POLICY "Authenticated users can view user streaks" ON public.user_streaks
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "Users can view their own subscriptions" ON public.user_subscriptions
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Admins can view all video plans" ON public.user_video_plans
  AS PERMISSIVE FOR SELECT TO public
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users can view their own video plan" ON public.user_video_plans
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Anyone can view shared videos by slug" ON public.user_videos
  AS PERMISSIVE FOR SELECT TO anon, authenticated
  USING ((share_slug IS NOT NULL));

CREATE POLICY "Users can create their own videos" ON public.user_videos
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can delete their own videos" ON public.user_videos
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can update their own videos" ON public.user_videos
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view their own videos" ON public.user_videos
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Authenticated users can view user xp" ON public.user_xp
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "Anyone can view public VSL projects" ON public.vsl_projects
  AS PERMISSIVE FOR SELECT TO public
  USING ((is_public = true));

CREATE POLICY "Anyone can view public VSLs" ON public.vsl_projects
  AS PERMISSIVE FOR SELECT TO public
  USING ((is_public = true));

CREATE POLICY "Anyone can view public shared VSL projects" ON public.vsl_projects
  AS PERMISSIVE FOR SELECT TO public
  USING ((is_public = true));

CREATE POLICY "Users can create their own VSL projects" ON public.vsl_projects
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can delete their own VSL projects" ON public.vsl_projects
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can update their own VSL projects" ON public.vsl_projects
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view their own VSL projects" ON public.vsl_projects
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Admins can view waitlist" ON public.waitlist
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Anyone can join waitlist" ON public.waitlist
  AS PERMISSIVE FOR INSERT TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Invite recipients can update invite status" ON public.workspace_invites
  AS PERMISSIVE FOR UPDATE TO public
  USING ((email IN ( SELECT profiles.email
   FROM profiles
  WHERE (profiles.id = auth.uid()))));

CREATE POLICY "Users can view invites for their workspaces" ON public.workspace_invites
  AS PERMISSIVE FOR SELECT TO public
  USING (((EXISTS ( SELECT 1
   FROM workspaces w
  WHERE ((w.id = workspace_invites.workspace_id) AND ((w.owner_id = auth.uid()) OR (EXISTS ( SELECT 1
           FROM workspace_members wm
          WHERE ((wm.workspace_id = w.id) AND (wm.user_id = auth.uid())))))))) OR (email IN ( SELECT profiles.email
   FROM profiles
  WHERE (profiles.id = auth.uid())))));

CREATE POLICY "Workspace owners and admins can create invites" ON public.workspace_invites
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK (((auth.uid() = invited_by) AND (EXISTS ( SELECT 1
   FROM workspaces w
  WHERE ((w.id = workspace_invites.workspace_id) AND ((w.owner_id = auth.uid()) OR (EXISTS ( SELECT 1
           FROM workspace_members wm
          WHERE ((wm.workspace_id = w.id) AND (wm.user_id = auth.uid()) AND (wm.role = ANY (ARRAY['owner'::text, 'admin'::text])))))))))));

CREATE POLICY "Workspace owners and admins can add members" ON public.workspace_members
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK (((EXISTS ( SELECT 1
   FROM workspaces
  WHERE ((workspaces.id = workspace_members.workspace_id) AND (workspaces.owner_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM workspace_members wm
  WHERE ((wm.workspace_id = workspace_members.workspace_id) AND (wm.user_id = auth.uid()) AND (wm.role = ANY (ARRAY['owner'::text, 'admin'::text])))))));

CREATE POLICY "Workspace owners and admins can remove members" ON public.workspace_members
  AS PERMISSIVE FOR DELETE TO public
  USING (((EXISTS ( SELECT 1
   FROM workspaces
  WHERE ((workspaces.id = workspace_members.workspace_id) AND (workspaces.owner_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM workspace_members wm
  WHERE ((wm.workspace_id = workspace_members.workspace_id) AND (wm.user_id = auth.uid()) AND (wm.role = ANY (ARRAY['owner'::text, 'admin'::text])))))));

CREATE POLICY "Workspace owners and admins can update member roles" ON public.workspace_members
  AS PERMISSIVE FOR UPDATE TO public
  USING (((EXISTS ( SELECT 1
   FROM workspaces
  WHERE ((workspaces.id = workspace_members.workspace_id) AND (workspaces.owner_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM workspace_members wm
  WHERE ((wm.workspace_id = workspace_members.workspace_id) AND (wm.user_id = auth.uid()) AND (wm.role = ANY (ARRAY['owner'::text, 'admin'::text])))))));

CREATE POLICY "workspace_members_select_admin" ON public.workspace_members
  AS PERMISSIVE FOR SELECT TO public
  USING (is_workspace_admin(auth.uid(), workspace_id));

CREATE POLICY "workspace_members_select_own" ON public.workspace_members
  AS PERMISSIVE FOR SELECT TO public
  USING ((user_id = auth.uid()));

CREATE POLICY "Beast, Elite, and Admin users can create workspaces" ON public.workspaces
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK (((auth.uid() = owner_id) AND (has_role(auth.uid(), 'beast'::app_role) OR has_role(auth.uid(), 'elite_member'::app_role) OR has_role(auth.uid(), 'admin'::app_role))));

CREATE POLICY "Members can view their workspaces" ON public.workspaces
  AS PERMISSIVE FOR SELECT TO public
  USING ((id IN ( SELECT workspace_members.workspace_id
   FROM workspace_members
  WHERE (workspace_members.user_id = auth.uid()))));

CREATE POLICY "Owners can view their workspaces" ON public.workspaces
  AS PERMISSIVE FOR SELECT TO public
  USING ((owner_id = auth.uid()));

CREATE POLICY "Workspace owners can delete their workspaces" ON public.workspaces
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = owner_id));

CREATE POLICY "Workspace owners can update their workspaces" ON public.workspaces
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = owner_id));

CREATE POLICY "Users can view own XP transactions" ON public.xp_transactions
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can create their own youtube script projects" ON public.youtube_script_projects
  AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can delete their own youtube script projects" ON public.youtube_script_projects
  AS PERMISSIVE FOR DELETE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can update their own youtube script projects" ON public.youtube_script_projects
  AS PERMISSIVE FOR UPDATE TO public
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can view their own youtube script projects" ON public.youtube_script_projects
  AS PERMISSIVE FOR SELECT TO public
  USING ((auth.uid() = user_id));

-- GRANTs on public tables
