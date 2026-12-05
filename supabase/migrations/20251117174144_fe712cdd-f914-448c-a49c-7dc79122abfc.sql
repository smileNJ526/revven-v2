-- Add service role INSERT policies to tables that don't have them

CREATE POLICY "Service role can insert brand_voice_responses"
ON public.brand_voice_responses FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert brand_voices"
ON public.brand_voices FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert campaign_emails"
ON public.campaign_emails FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert campaigns"
ON public.campaigns FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert chat_memory"
ON public.chat_memory FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert community_libraries"
ON public.community_libraries FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert competitor_funnel_pages"
ON public.competitor_funnel_pages FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert competitors"
ON public.competitors FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert content_calendars"
ON public.content_calendars FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert conversations"
ON public.conversations FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert custom_categories"
ON public.custom_categories FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert ebook_projects"
ON public.ebook_projects FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert email_projects"
ON public.email_projects FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert email_sequences"
ON public.email_sequences FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert frameworks"
ON public.frameworks FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert gamma_generations"
ON public.gamma_generations FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert hire_postings"
ON public.hire_postings FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert image_packs"
ON public.image_packs FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert image_tags"
ON public.image_tags FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert invite_code_usage"
ON public.invite_code_usage FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert invite_codes"
ON public.invite_codes FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert invite_requests"
ON public.invite_requests FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert knowledge_base_chunks"
ON public.knowledge_base_chunks FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert knowledge_base_documents"
ON public.knowledge_base_documents FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert knowledge_bases"
ON public.knowledge_bases FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert landing_page_projects"
ON public.landing_page_projects FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert messages"
ON public.messages FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert morph_styles"
ON public.morph_styles FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert my_emails"
ON public.my_emails FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert offers"
ON public.offers FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert pack_items"
ON public.pack_items FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert profiles"
ON public.profiles FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert prompt_ratings"
ON public.prompt_ratings FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert prompts"
ON public.prompts FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert recommendations_given"
ON public.recommendations_given FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert remembered_messages"
ON public.remembered_messages FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert sequence_emails"
ON public.sequence_emails FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert suggestion_comments"
ON public.suggestion_comments FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert suggestions"
ON public.suggestions FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert tools"
ON public.tools FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert top_prompts"
ON public.top_prompts FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert trained_loras"
ON public.trained_loras FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert user_comparison_settings"
ON public.user_comparison_settings FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert user_gamma_plans"
ON public.user_gamma_plans FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert user_goals"
ON public.user_goals FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert user_images"
ON public.user_images FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert user_integrations"
ON public.user_integrations FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert user_late_profiles"
ON public.user_late_profiles FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert user_roles"
ON public.user_roles FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert vsl_projects"
ON public.vsl_projects FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert waitlist"
ON public.waitlist FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert workspace_invites"
ON public.workspace_invites FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert workspace_members"
ON public.workspace_members FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "Service role can insert workspaces"
ON public.workspaces FOR INSERT TO service_role WITH CHECK (true);