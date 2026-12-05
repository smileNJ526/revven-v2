
-- Fix function search_path
CREATE OR REPLACE FUNCTION public.update_lead_magnet_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public
AS $function$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $function$;

-- Drop all remaining Service role always-true policies
DROP POLICY IF EXISTS "Service role can insert invite_requests" ON public.invite_requests;
DROP POLICY IF EXISTS "Service role can insert knowledge_base_chunks" ON public.knowledge_base_chunks;
DROP POLICY IF EXISTS "Service role can manage chunks" ON public.knowledge_base_chunks;
DROP POLICY IF EXISTS "Service role can insert knowledge_base_documents" ON public.knowledge_base_documents;
DROP POLICY IF EXISTS "Service role can insert knowledge_bases" ON public.knowledge_bases;
DROP POLICY IF EXISTS "Service role can insert landing page analysis" ON public.landing_page_analysis;
DROP POLICY IF EXISTS "Service role can update landing page analysis" ON public.landing_page_analysis;
DROP POLICY IF EXISTS "Service role can insert landing_page_projects" ON public.landing_page_projects;
DROP POLICY IF EXISTS "Service role can insert lead magnets" ON public.lead_magnet_projects;
DROP POLICY IF EXISTS "Service role can insert messages" ON public.messages;
DROP POLICY IF EXISTS "Service role can insert morph_styles" ON public.morph_styles;
DROP POLICY IF EXISTS "Service role can insert analysis" ON public.my_email_analysis;
DROP POLICY IF EXISTS "Service role can update analysis" ON public.my_email_analysis;
DROP POLICY IF EXISTS "Service role can insert my_emails" ON public.my_emails;
DROP POLICY IF EXISTS "Service role can insert notifications" ON public.notifications;
DROP POLICY IF EXISTS "Service role can insert offer_emails" ON public.offer_emails;
DROP POLICY IF EXISTS "Service role can insert offers" ON public.offers;
DROP POLICY IF EXISTS "Service role only access" ON public.old_users;
DROP POLICY IF EXISTS "Service role can insert pack_items" ON public.pack_items;
DROP POLICY IF EXISTS "Service role can insert profiles" ON public.profiles;
DROP POLICY IF EXISTS "Service role can insert prompt_ratings" ON public.prompt_ratings;
DROP POLICY IF EXISTS "Service role can insert prompts" ON public.prompts;
DROP POLICY IF EXISTS "Service role can insert recommendations_given" ON public.recommendations_given;
DROP POLICY IF EXISTS "Service role can manage recommendations" ON public.recommendations_given;
DROP POLICY IF EXISTS "Service role can insert remembered_messages" ON public.remembered_messages;
DROP POLICY IF EXISTS "Service role can insert sequence_emails" ON public.sequence_emails;
DROP POLICY IF EXISTS "Service role can insert suggestion_comments" ON public.suggestion_comments;
DROP POLICY IF EXISTS "Service role can insert suggestions" ON public.suggestions;
DROP POLICY IF EXISTS "Service role can insert tools" ON public.tools;
DROP POLICY IF EXISTS "Service role can insert top_prompts" ON public.top_prompts;
DROP POLICY IF EXISTS "Service role can insert trained_loras" ON public.trained_loras;
DROP POLICY IF EXISTS "Service role can insert usage_logs" ON public.usage_logs;
DROP POLICY IF EXISTS "Service role can manage user badges" ON public.user_badges;
DROP POLICY IF EXISTS "Service role can insert user_comparison_settings" ON public.user_comparison_settings;
DROP POLICY IF EXISTS "Service role can insert user_gamma_plans" ON public.user_gamma_plans;
DROP POLICY IF EXISTS "Service role can insert user_goals" ON public.user_goals;
DROP POLICY IF EXISTS "Service role can insert user_roles" ON public.user_roles;
DROP POLICY IF EXISTS "Service role can insert user_streaks" ON public.user_streaks;
DROP POLICY IF EXISTS "Service role can manage streaks" ON public.user_streaks;
DROP POLICY IF EXISTS "Service role can insert user_xp" ON public.user_xp;
DROP POLICY IF EXISTS "Service role can manage xp" ON public.user_xp;
DROP POLICY IF EXISTS "Service role can insert workspaces" ON public.workspaces;
-- Additional tables found in query
DROP POLICY IF EXISTS "Service role can insert user_images" ON public.user_images;
DROP POLICY IF EXISTS "Service role can insert user_integrations" ON public.user_integrations;
DROP POLICY IF EXISTS "Service role can insert user_late_profiles" ON public.user_late_profiles;
DROP POLICY IF EXISTS "Service role can insert user_video_plans" ON public.user_video_plans;
DROP POLICY IF EXISTS "Service role can insert user_videos" ON public.user_videos;
DROP POLICY IF EXISTS "Service role can insert vsl_projects" ON public.vsl_projects;
DROP POLICY IF EXISTS "Service role can insert waitlist" ON public.waitlist;
DROP POLICY IF EXISTS "Service role can insert workspace_invites" ON public.workspace_invites;
DROP POLICY IF EXISTS "Service role can insert workspace_members" ON public.workspace_members;
DROP POLICY IF EXISTS "Service role can insert xp_transactions" ON public.xp_transactions;
DROP POLICY IF EXISTS "Service role can insert youtube_script_projects" ON public.youtube_script_projects;
DROP POLICY IF EXISTS "Service role can insert usage logs" ON public.usage_logs;
