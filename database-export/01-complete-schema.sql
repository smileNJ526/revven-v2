-- Complete schema for public (tables, columns, PKs, FKs, uniques, checks, indexes, triggers)
-- Generated fresh from pg_catalog / information_schema

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS vector;

-- =============== TABLE: public.activity_feed ===============
CREATE TABLE public.activity_feed (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  event_type text NOT NULL,
  event_data jsonb DEFAULT '{}'::jsonb NOT NULL,
  is_public boolean DEFAULT true NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id)
);

ALTER TABLE public.activity_feed ADD CONSTRAINT activity_feed_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_activity_feed_created_at ON public.activity_feed USING btree (created_at DESC);
CREATE INDEX idx_activity_feed_public ON public.activity_feed USING btree (is_public, created_at DESC);
CREATE INDEX idx_activity_feed_user_id ON public.activity_feed USING btree (user_id);

-- =============== TABLE: public.badges ===============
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
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT badges_name_key UNIQUE (name)
);

-- =============== TABLE: public.brand_voice_responses ===============
CREATE TABLE public.brand_voice_responses (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  brand_voice_id uuid NOT NULL,
  question_id integer NOT NULL,
  question_text text NOT NULL,
  response_text text,
  audio_url text,
  response_method text,
  answered_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT brand_voice_responses_brand_voice_id_question_id_key UNIQUE (brand_voice_id, question_id),
  CONSTRAINT brand_voice_responses_response_method_check CHECK ((response_method = ANY (ARRAY['audio'::text, 'text'::text])))
);

ALTER TABLE public.brand_voice_responses ADD CONSTRAINT brand_voice_responses_brand_voice_id_fkey FOREIGN KEY (brand_voice_id) REFERENCES public.brand_voices(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE TRIGGER trigger_create_kb_on_brand_voice_complete AFTER INSERT ON public.brand_voice_responses FOR EACH ROW EXECUTE FUNCTION create_kb_for_completed_brand_voice();

-- =============== TABLE: public.brand_voices ===============
CREATE TABLE public.brand_voices (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  name text NOT NULL,
  completion_percentage integer DEFAULT 0 NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  version text DEFAULT 'full'::text NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT brand_voices_version_check CHECK ((version = ANY (ARRAY['full'::text, 'lite'::text])))
);

ALTER TABLE public.brand_voices ADD CONSTRAINT brand_voices_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE TRIGGER update_brand_voices_updated_at BEFORE UPDATE ON public.brand_voices FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============== TABLE: public.campaign_emails ===============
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
  is_primary_variant boolean DEFAULT true,
  PRIMARY KEY (id),
  CONSTRAINT campaign_emails_campaign_id_sequence_order_key UNIQUE (campaign_id, sequence_order),
  CONSTRAINT campaign_emails_conversion_score_check CHECK (((conversion_score >= 0) AND (conversion_score <= 100))),
  CONSTRAINT campaign_emails_engagement_score_check CHECK (((engagement_score >= 0) AND (engagement_score <= 100))),
  CONSTRAINT campaign_emails_readability_score_check CHECK (((readability_score >= 0) AND (readability_score <= 100)))
);

ALTER TABLE public.campaign_emails ADD CONSTRAINT campaign_emails_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES public.campaigns(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_campaign_emails_campaign_id ON public.campaign_emails USING btree (campaign_id);
CREATE INDEX idx_campaign_emails_sequence ON public.campaign_emails USING btree (campaign_id, sequence_order);
CREATE INDEX idx_campaign_emails_variant ON public.campaign_emails USING btree (campaign_id, variant_label);

CREATE TRIGGER update_campaign_emails_updated_at BEFORE UPDATE ON public.campaign_emails FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============== TABLE: public.campaigns ===============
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
  is_draft boolean DEFAULT false,
  PRIMARY KEY (id),
  CONSTRAINT campaigns_campaign_type_check CHECK ((campaign_type = ANY (ARRAY['single'::text, 'sequence'::text]))),
  CONSTRAINT campaigns_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'in_progress'::text, 'completed'::text])))
);

ALTER TABLE public.campaigns ADD CONSTRAINT campaigns_kb_id_fkey FOREIGN KEY (kb_id) REFERENCES public.knowledge_bases(id) ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE public.campaigns ADD CONSTRAINT campaigns_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE public.campaigns ADD CONSTRAINT campaigns_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE SET NULL ON UPDATE NO ACTION;

CREATE INDEX idx_campaigns_email_type ON public.campaigns USING btree (email_type);
CREATE INDEX idx_campaigns_kb_id ON public.campaigns USING btree (kb_id);
CREATE INDEX idx_campaigns_user_draft ON public.campaigns USING btree (user_id, is_draft);
CREATE INDEX idx_campaigns_user_id ON public.campaigns USING btree (user_id);
CREATE INDEX idx_campaigns_workspace_id ON public.campaigns USING btree (workspace_id);

CREATE TRIGGER update_campaigns_updated_at BEFORE UPDATE ON public.campaigns FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============== TABLE: public.challenge_progress ===============
CREATE TABLE public.challenge_progress (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  challenge_id uuid NOT NULL,
  current_value integer DEFAULT 0 NOT NULL,
  completed_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT challenge_progress_user_id_challenge_id_key UNIQUE (user_id, challenge_id)
);

ALTER TABLE public.challenge_progress ADD CONSTRAINT challenge_progress_challenge_id_fkey FOREIGN KEY (challenge_id) REFERENCES public.challenges(id) ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE public.challenge_progress ADD CONSTRAINT challenge_progress_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_challenge_progress_user ON public.challenge_progress USING btree (user_id);

-- =============== TABLE: public.challenges ===============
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
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id)
);

ALTER TABLE public.challenges ADD CONSTRAINT challenges_badge_id_fkey FOREIGN KEY (badge_id) REFERENCES public.badges(id) ON DELETE NO ACTION ON UPDATE NO ACTION;

CREATE INDEX idx_challenges_active ON public.challenges USING btree (is_active, ends_at);

-- =============== TABLE: public.chat_jobs ===============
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
  metadata jsonb DEFAULT '{}'::jsonb,
  PRIMARY KEY (id)
);

ALTER TABLE public.chat_jobs ADD CONSTRAINT chat_jobs_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES public.conversations(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_chat_jobs_conversation ON public.chat_jobs USING btree (conversation_id);
CREATE INDEX idx_chat_jobs_queued ON public.chat_jobs USING btree (status, created_at) WHERE (status = 'queued'::text);
CREATE INDEX idx_chat_jobs_user_status ON public.chat_jobs USING btree (user_id, status);

-- =============== TABLE: public.chat_memory ===============
CREATE TABLE public.chat_memory (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  summary text NOT NULL,
  original_message_id uuid NOT NULL,
  conversation_context text,
  embedding vector(1536),
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id)
);

ALTER TABLE public.chat_memory ADD CONSTRAINT fk_message FOREIGN KEY (original_message_id) REFERENCES public.messages(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_chat_memory_message_id ON public.chat_memory USING btree (original_message_id);
CREATE INDEX idx_chat_memory_user_id ON public.chat_memory USING btree (user_id);

-- =============== TABLE: public.coloring_book_projects ===============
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
  allow_download boolean DEFAULT true NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT coloring_book_projects_share_slug_key UNIQUE (share_slug)
);

CREATE INDEX idx_coloring_book_user_id ON public.coloring_book_projects USING btree (user_id, created_at DESC);

CREATE TRIGGER update_coloring_book_projects_updated_at BEFORE UPDATE ON public.coloring_book_projects FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============== TABLE: public.community_libraries ===============
CREATE TABLE public.community_libraries (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  pack_id uuid NOT NULL,
  shared_by uuid NOT NULL,
  view_count integer DEFAULT 0,
  featured boolean DEFAULT false,
  shared_at timestamp with time zone DEFAULT now(),
  PRIMARY KEY (id)
);

ALTER TABLE public.community_libraries ADD CONSTRAINT community_libraries_pack_id_fkey FOREIGN KEY (pack_id) REFERENCES public.image_packs(id) ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE public.community_libraries ADD CONSTRAINT community_libraries_shared_by_fkey FOREIGN KEY (shared_by) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_community_libraries_pack_id ON public.community_libraries USING btree (pack_id);

-- =============== TABLE: public.community_posts ===============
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
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id)
);

ALTER TABLE public.community_posts ADD CONSTRAINT community_posts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_community_posts_created ON public.community_posts USING btree (created_at DESC);
CREATE INDEX idx_community_posts_user ON public.community_posts USING btree (user_id);

CREATE TRIGGER tr_award_xp_post_created AFTER INSERT ON public.community_posts FOR EACH ROW EXECUTE FUNCTION award_xp_on_post_created();

-- =============== TABLE: public.competitor_email_analysis ===============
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
  PRIMARY KEY (id),
  CONSTRAINT competitor_email_analysis_email_id_key UNIQUE (email_id),
  CONSTRAINT competitor_email_analysis_copy_quality_score_check CHECK (((copy_quality_score >= 0) AND (copy_quality_score <= 100))),
  CONSTRAINT competitor_email_analysis_cta_score_check CHECK (((cta_score >= 0) AND (cta_score <= 100))),
  CONSTRAINT competitor_email_analysis_effectiveness_score_check CHECK (((effectiveness_score >= 0) AND (effectiveness_score <= 100))),
  CONSTRAINT competitor_email_analysis_subject_line_score_check CHECK (((subject_line_score >= 0) AND (subject_line_score <= 100)))
);

ALTER TABLE public.competitor_email_analysis ADD CONSTRAINT competitor_email_analysis_email_id_fkey FOREIGN KEY (email_id) REFERENCES public.competitor_emails(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_competitor_email_analysis_email ON public.competitor_email_analysis USING btree (email_id);

-- =============== TABLE: public.competitor_emails ===============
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
  external_email_id text,
  PRIMARY KEY (id)
);

ALTER TABLE public.competitor_emails ADD CONSTRAINT competitor_emails_competitor_id_fkey FOREIGN KEY (competitor_id) REFERENCES public.competitors(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE UNIQUE INDEX competitor_emails_external_id_unique ON public.competitor_emails USING btree (competitor_id, external_email_id) WHERE (external_email_id IS NOT NULL);
CREATE INDEX idx_competitor_emails_competitor ON public.competitor_emails USING btree (competitor_id);
CREATE INDEX idx_competitor_emails_send_date ON public.competitor_emails USING btree (send_datetime DESC);

-- =============== TABLE: public.competitor_funnel_pages ===============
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
  updated_at timestamp with time zone DEFAULT now(),
  PRIMARY KEY (id)
);

ALTER TABLE public.competitor_funnel_pages ADD CONSTRAINT competitor_funnel_pages_competitor_id_fkey FOREIGN KEY (competitor_id) REFERENCES public.competitors(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_competitor_funnel_pages_competitor_id ON public.competitor_funnel_pages USING btree (competitor_id);
CREATE INDEX idx_competitor_funnel_pages_sequence ON public.competitor_funnel_pages USING btree (competitor_id, sequence_order);

CREATE TRIGGER update_competitor_funnel_pages_updated_at BEFORE UPDATE ON public.competitor_funnel_pages FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============== TABLE: public.competitor_optin_page_analysis ===============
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
  html_content text,
  PRIMARY KEY (id),
  CONSTRAINT competitor_optin_page_analysis_competitor_id_key UNIQUE (competitor_id)
);

ALTER TABLE public.competitor_optin_page_analysis ADD CONSTRAINT competitor_optin_page_analysis_competitor_id_fkey FOREIGN KEY (competitor_id) REFERENCES public.competitors(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_competitor_optin_page_analysis_competitor_id ON public.competitor_optin_page_analysis USING btree (competitor_id);

-- =============== TABLE: public.competitors ===============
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
  most_common_send_time time without time zone,
  PRIMARY KEY (id),
  CONSTRAINT competitors_monitoring_email_key UNIQUE (monitoring_email)
);

ALTER TABLE public.competitors ADD CONSTRAINT competitors_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_competitors_user ON public.competitors USING btree (user_id);

CREATE TRIGGER update_competitors_updated_at BEFORE UPDATE ON public.competitors FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============== TABLE: public.content_calendar_projects ===============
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
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id)
);

CREATE INDEX idx_content_calendar_projects_user ON public.content_calendar_projects USING btree (user_id);

CREATE TRIGGER update_content_calendar_projects_updated_at BEFORE UPDATE ON public.content_calendar_projects FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============== TABLE: public.content_calendars ===============
CREATE TABLE public.content_calendars (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  project_id text NOT NULL,
  project_name text NOT NULL,
  business_name text NOT NULL,
  week_range text NOT NULL,
  calendar_data jsonb NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id)
);

CREATE INDEX idx_content_calendars_project_id ON public.content_calendars USING btree (project_id);
CREATE INDEX idx_content_calendars_user_id ON public.content_calendars USING btree (user_id, created_at DESC);

CREATE TRIGGER update_content_calendars_updated_at BEFORE UPDATE ON public.content_calendars FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============== TABLE: public.conversations ===============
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
  summary_updated_at timestamp with time zone,
  PRIMARY KEY (id)
);

CREATE INDEX idx_conversations_deleted_at ON public.conversations USING btree (deleted_at) WHERE (deleted_at IS NULL);
CREATE INDEX idx_conversations_updated_at ON public.conversations USING btree (updated_at DESC);
CREATE INDEX idx_conversations_user_active ON public.conversations USING btree (user_id, updated_at DESC) WHERE (deleted_at IS NULL);
CREATE INDEX idx_conversations_user_id ON public.conversations USING btree (user_id);

-- =============== TABLE: public.custom_categories ===============
CREATE TABLE public.custom_categories (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  name text NOT NULL,
  color text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT custom_categories_user_id_name_key UNIQUE (user_id, name)
);

CREATE INDEX idx_custom_categories_user_id ON public.custom_categories USING btree (user_id);

-- =============== TABLE: public.direct_messages ===============
CREATE TABLE public.direct_messages (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  conversation_id uuid NOT NULL,
  sender_id uuid NOT NULL,
  content text NOT NULL,
  read_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id)
);

ALTER TABLE public.direct_messages ADD CONSTRAINT direct_messages_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES public.dm_conversations(id) ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE public.direct_messages ADD CONSTRAINT direct_messages_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_direct_messages_conversation ON public.direct_messages USING btree (conversation_id, created_at DESC);
CREATE INDEX idx_direct_messages_unread ON public.direct_messages USING btree (conversation_id, read_at) WHERE (read_at IS NULL);

-- =============== TABLE: public.dm_conversations ===============
CREATE TABLE public.dm_conversations (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  participant_1 uuid NOT NULL,
  participant_2 uuid NOT NULL,
  last_message_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT dm_conversations_participant_1_participant_2_key UNIQUE (participant_1, participant_2),
  CONSTRAINT dm_conversations_check CHECK ((participant_1 < participant_2))
);

ALTER TABLE public.dm_conversations ADD CONSTRAINT dm_conversations_participant_1_fkey FOREIGN KEY (participant_1) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE public.dm_conversations ADD CONSTRAINT dm_conversations_participant_2_fkey FOREIGN KEY (participant_2) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_dm_conversations_participants ON public.dm_conversations USING btree (participant_1, participant_2);

-- =============== TABLE: public.ebook_projects ===============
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
  allow_download boolean DEFAULT true NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT ebook_projects_share_slug_key UNIQUE (share_slug)
);

ALTER TABLE public.ebook_projects ADD CONSTRAINT ebook_projects_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE public.ebook_projects ADD CONSTRAINT ebook_projects_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE SET NULL ON UPDATE NO ACTION;

CREATE INDEX idx_ebook_projects_is_public ON public.ebook_projects USING btree (is_public) WHERE (is_public = true);
CREATE INDEX idx_ebook_projects_user_id ON public.ebook_projects USING btree (user_id, created_at DESC);

CREATE TRIGGER update_ebook_projects_updated_at BEFORE UPDATE ON public.ebook_projects FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============== TABLE: public.email_comparisons ===============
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
  compared_at timestamp with time zone DEFAULT now(),
  PRIMARY KEY (id),
  CONSTRAINT email_comparisons_my_email_id_key UNIQUE (my_email_id)
);

ALTER TABLE public.email_comparisons ADD CONSTRAINT email_comparisons_my_email_id_fkey FOREIGN KEY (my_email_id) REFERENCES public.my_emails(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_email_comparisons_my_email ON public.email_comparisons USING btree (my_email_id);

-- =============== TABLE: public.email_projects ===============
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
  PRIMARY KEY (id),
  CONSTRAINT email_projects_emotional_intensity_check CHECK (((emotional_intensity >= 1) AND (emotional_intensity <= 10))),
  CONSTRAINT email_projects_formality_level_check CHECK (((formality_level >= 1) AND (formality_level <= 10)))
);

ALTER TABLE public.email_projects ADD CONSTRAINT email_projects_brand_voice_id_fkey FOREIGN KEY (brand_voice_id) REFERENCES public.brand_voices(id) ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE public.email_projects ADD CONSTRAINT email_projects_kb_id_fkey FOREIGN KEY (kb_id) REFERENCES public.knowledge_bases(id) ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE public.email_projects ADD CONSTRAINT email_projects_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_email_projects_created_at ON public.email_projects USING btree (created_at DESC);
CREATE INDEX idx_email_projects_kb_id ON public.email_projects USING btree (kb_id);
CREATE INDEX idx_email_projects_user_id ON public.email_projects USING btree (user_id);

-- =============== TABLE: public.email_sequences ===============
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
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT email_sequences_sequence_type_check CHECK ((sequence_type = ANY (ARRAY['welcome'::text, 'nurture'::text, 'onboarding'::text, 'sales'::text, 're-engagement'::text, 'abandoned-cart'::text, 'educational'::text, 'custom'::text])))
);

ALTER TABLE public.email_sequences ADD CONSTRAINT email_sequences_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE public.email_sequences ADD CONSTRAINT email_sequences_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_email_sequences_user_id ON public.email_sequences USING btree (user_id);
CREATE INDEX idx_email_sequences_workspace_id ON public.email_sequences USING btree (workspace_id);

CREATE TRIGGER update_email_sequences_updated_at BEFORE UPDATE ON public.email_sequences FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============== TABLE: public.form_submissions ===============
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
  created_at timestamp with time zone DEFAULT now(),
  PRIMARY KEY (id)
);

ALTER TABLE public.form_submissions ADD CONSTRAINT form_submissions_landing_page_id_fkey FOREIGN KEY (landing_page_id) REFERENCES public.landing_page_projects(id) ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE public.form_submissions ADD CONSTRAINT form_submissions_lead_magnet_id_fkey FOREIGN KEY (lead_magnet_id) REFERENCES public.lead_magnet_projects(id) ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE public.form_submissions ADD CONSTRAINT form_submissions_sequence_id_fkey FOREIGN KEY (sequence_id) REFERENCES public.email_sequences(id) ON DELETE NO ACTION ON UPDATE NO ACTION;

CREATE INDEX idx_form_submissions_created ON public.form_submissions USING btree (created_at DESC);
CREATE INDEX idx_form_submissions_email ON public.form_submissions USING btree (email);
CREATE INDEX idx_form_submissions_landing_page ON public.form_submissions USING btree (landing_page_id);
CREATE INDEX idx_form_submissions_lead_magnet ON public.form_submissions USING btree (lead_magnet_id);

-- =============== TABLE: public.forum_categories ===============
CREATE TABLE public.forum_categories (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  name text NOT NULL,
  slug text NOT NULL,
  description text,
  icon text DEFAULT '💬'::text NOT NULL,
  display_order integer DEFAULT 0 NOT NULL,
  thread_count integer DEFAULT 0 NOT NULL,
  is_active boolean DEFAULT true NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT forum_categories_slug_key UNIQUE (slug)
);

-- =============== TABLE: public.forum_replies ===============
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
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id)
);

ALTER TABLE public.forum_replies ADD CONSTRAINT forum_replies_parent_reply_id_fkey FOREIGN KEY (parent_reply_id) REFERENCES public.forum_replies(id) ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE public.forum_replies ADD CONSTRAINT forum_replies_thread_id_fkey FOREIGN KEY (thread_id) REFERENCES public.forum_threads(id) ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE public.forum_replies ADD CONSTRAINT forum_replies_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_forum_replies_thread ON public.forum_replies USING btree (thread_id, created_at);

CREATE TRIGGER tr_award_xp_reply_created AFTER INSERT ON public.forum_replies FOR EACH ROW EXECUTE FUNCTION award_xp_on_reply_created();

-- =============== TABLE: public.forum_threads ===============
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
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id)
);

ALTER TABLE public.forum_threads ADD CONSTRAINT forum_threads_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.forum_categories(id) ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE public.forum_threads ADD CONSTRAINT forum_threads_last_reply_by_fkey FOREIGN KEY (last_reply_by) REFERENCES auth.users(id) ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE public.forum_threads ADD CONSTRAINT forum_threads_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_forum_threads_category ON public.forum_threads USING btree (category_id, created_at DESC);
CREATE INDEX idx_forum_threads_user ON public.forum_threads USING btree (user_id);

CREATE TRIGGER on_thread_delete AFTER DELETE ON public.forum_threads FOR EACH ROW EXECUTE FUNCTION update_forum_category_thread_count();
CREATE TRIGGER on_thread_insert AFTER INSERT ON public.forum_threads FOR EACH ROW EXECUTE FUNCTION update_forum_category_thread_count();
CREATE TRIGGER on_thread_update AFTER UPDATE ON public.forum_threads FOR EACH ROW EXECUTE FUNCTION update_forum_category_thread_count();
CREATE TRIGGER tr_award_xp_thread_created AFTER INSERT ON public.forum_threads FOR EACH ROW EXECUTE FUNCTION award_xp_on_thread_created();

-- =============== TABLE: public.forum_votes ===============
CREATE TABLE public.forum_votes (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  thread_id uuid,
  reply_id uuid,
  vote_type text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT forum_votes_user_id_reply_id_key UNIQUE (user_id, reply_id),
  CONSTRAINT forum_votes_user_id_thread_id_key UNIQUE (user_id, thread_id),
  CONSTRAINT forum_votes_check CHECK ((((thread_id IS NOT NULL) AND (reply_id IS NULL)) OR ((thread_id IS NULL) AND (reply_id IS NOT NULL)))),
  CONSTRAINT forum_votes_vote_type_check CHECK ((vote_type = ANY (ARRAY['up'::text, 'down'::text])))
);

ALTER TABLE public.forum_votes ADD CONSTRAINT forum_votes_reply_id_fkey FOREIGN KEY (reply_id) REFERENCES public.forum_replies(id) ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE public.forum_votes ADD CONSTRAINT forum_votes_thread_id_fkey FOREIGN KEY (thread_id) REFERENCES public.forum_threads(id) ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE public.forum_votes ADD CONSTRAINT forum_votes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

-- =============== TABLE: public.frameworks ===============
CREATE TABLE public.frameworks (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  framework_name text NOT NULL,
  description text,
  category text,
  times_used integer DEFAULT 0,
  example_email_ids jsonb DEFAULT '[]'::jsonb,
  created_at timestamp with time zone DEFAULT now(),
  PRIMARY KEY (id),
  CONSTRAINT frameworks_framework_name_key UNIQUE (framework_name)
);

-- =============== TABLE: public.funnel_blueprint_projects ===============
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
  updated_at timestamp with time zone DEFAULT now(),
  PRIMARY KEY (id)
);

CREATE INDEX idx_funnel_blueprint_projects_status ON public.funnel_blueprint_projects USING btree (status);
CREATE INDEX idx_funnel_blueprint_projects_user_id ON public.funnel_blueprint_projects USING btree (user_id);

-- =============== TABLE: public.funnel_blueprint_sections ===============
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
  updated_at timestamp with time zone DEFAULT now(),
  PRIMARY KEY (id)
);

ALTER TABLE public.funnel_blueprint_sections ADD CONSTRAINT funnel_blueprint_sections_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.funnel_blueprint_projects(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_funnel_blueprint_sections_project_id ON public.funnel_blueprint_sections USING btree (project_id);
CREATE INDEX idx_funnel_blueprint_sections_type ON public.funnel_blueprint_sections USING btree (section_type);

-- =============== TABLE: public.gamma_generations ===============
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
  storage_path text,
  PRIMARY KEY (id)
);

CREATE INDEX idx_gamma_generations_user_id ON public.gamma_generations USING btree (user_id, created_at DESC);

CREATE TRIGGER gamma_usage_trigger AFTER INSERT ON public.gamma_generations FOR EACH ROW EXECUTE FUNCTION update_gamma_usage();

-- =============== TABLE: public.ghl_sync_logs ===============
CREATE TABLE public.ghl_sync_logs (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  calendar_id uuid,
  days_synced integer NOT NULL,
  status text NOT NULL,
  error_message text,
  synced_at timestamp with time zone DEFAULT now(),
  PRIMARY KEY (id)
);

ALTER TABLE public.ghl_sync_logs ADD CONSTRAINT ghl_sync_logs_calendar_id_fkey FOREIGN KEY (calendar_id) REFERENCES public.content_calendars(id) ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE public.ghl_sync_logs ADD CONSTRAINT ghl_sync_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- =============== TABLE: public.hire_postings ===============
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
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id)
);

ALTER TABLE public.hire_postings ADD CONSTRAINT hire_postings_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE TRIGGER update_hire_postings_updated_at BEFORE UPDATE ON public.hire_postings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============== TABLE: public.image_packs ===============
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
  updated_at timestamp with time zone DEFAULT now(),
  PRIMARY KEY (id)
);

ALTER TABLE public.image_packs ADD CONSTRAINT image_packs_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_image_packs_is_published ON public.image_packs USING btree (is_published);
CREATE INDEX idx_image_packs_user_id ON public.image_packs USING btree (user_id);

CREATE TRIGGER update_image_packs_updated_at BEFORE UPDATE ON public.image_packs FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============== TABLE: public.image_tags ===============
CREATE TABLE public.image_tags (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  image_id uuid NOT NULL,
  tag text NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  PRIMARY KEY (id),
  CONSTRAINT image_tags_image_id_tag_key UNIQUE (image_id, tag)
);

ALTER TABLE public.image_tags ADD CONSTRAINT image_tags_image_id_fkey FOREIGN KEY (image_id) REFERENCES public.user_images(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_image_tags_image_id ON public.image_tags USING btree (image_id);
CREATE INDEX idx_image_tags_tag ON public.image_tags USING btree (tag);

-- =============== TABLE: public.improvement_tracking ===============
CREATE TABLE public.improvement_tracking (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  metric_name text NOT NULL,
  score integer NOT NULL,
  measurement_date date DEFAULT CURRENT_DATE,
  notes text,
  created_at timestamp with time zone DEFAULT now(),
  PRIMARY KEY (id)
);

ALTER TABLE public.improvement_tracking ADD CONSTRAINT improvement_tracking_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_improvement_tracking_date ON public.improvement_tracking USING btree (measurement_date DESC);
CREATE INDEX idx_improvement_tracking_metric ON public.improvement_tracking USING btree (metric_name);
CREATE INDEX idx_improvement_tracking_user ON public.improvement_tracking USING btree (user_id);

-- =============== TABLE: public.invite_code_usage ===============
CREATE TABLE public.invite_code_usage (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  invite_code_id uuid NOT NULL,
  user_id uuid NOT NULL,
  used_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT invite_code_usage_invite_code_id_user_id_key UNIQUE (invite_code_id, user_id)
);

ALTER TABLE public.invite_code_usage ADD CONSTRAINT invite_code_usage_invite_code_id_fkey FOREIGN KEY (invite_code_id) REFERENCES public.invite_codes(id) ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE public.invite_code_usage ADD CONSTRAINT invite_code_usage_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

-- =============== TABLE: public.invite_codes ===============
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
  PRIMARY KEY (id),
  CONSTRAINT invite_codes_code_key UNIQUE (code),
  CONSTRAINT invite_codes_code_format CHECK ((code ~ '^[A-Z0-9-]{6,20}$'::text)),
  CONSTRAINT invite_codes_membership_tier_check CHECK ((membership_tier = ANY (ARRAY['elite'::text, 'basic'::text])))
);

ALTER TABLE public.invite_codes ADD CONSTRAINT invite_codes_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE public.invite_codes ADD CONSTRAINT invite_codes_used_by_fkey FOREIGN KEY (used_by) REFERENCES auth.users(id) ON DELETE SET NULL ON UPDATE NO ACTION;

CREATE TRIGGER on_invite_code_created AFTER INSERT ON public.invite_codes FOR EACH ROW EXECUTE FUNCTION decrement_user_invites();

-- =============== TABLE: public.invite_requests ===============
CREATE TABLE public.invite_requests (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  message text,
  status text DEFAULT 'pending'::text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  resolved_at timestamp with time zone,
  resolved_by uuid,
  PRIMARY KEY (id),
  CONSTRAINT invite_requests_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text])))
);

ALTER TABLE public.invite_requests ADD CONSTRAINT invite_requests_resolved_by_fkey FOREIGN KEY (resolved_by) REFERENCES public.profiles(id) ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE public.invite_requests ADD CONSTRAINT invite_requests_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE ON UPDATE NO ACTION;

-- =============== TABLE: public.knowledge_base_chunks ===============
CREATE TABLE public.knowledge_base_chunks (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  document_id uuid NOT NULL,
  kb_id uuid NOT NULL,
  content text NOT NULL,
  embedding vector(1536),
  chunk_index integer NOT NULL,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id)
);

ALTER TABLE public.knowledge_base_chunks ADD CONSTRAINT knowledge_base_chunks_document_id_fkey FOREIGN KEY (document_id) REFERENCES public.knowledge_base_documents(id) ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE public.knowledge_base_chunks ADD CONSTRAINT knowledge_base_chunks_kb_id_fkey FOREIGN KEY (kb_id) REFERENCES public.knowledge_bases(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX knowledge_base_chunks_embedding_idx ON public.knowledge_base_chunks USING ivfflat (embedding vector_cosine_ops) WITH (lists='100');
CREATE INDEX knowledge_base_chunks_kb_id_idx ON public.knowledge_base_chunks USING btree (kb_id);

-- =============== TABLE: public.knowledge_base_documents ===============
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
  error_message text,
  PRIMARY KEY (id)
);

ALTER TABLE public.knowledge_base_documents ADD CONSTRAINT knowledge_base_documents_kb_id_fkey FOREIGN KEY (kb_id) REFERENCES public.knowledge_bases(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_kb_documents_kb_id ON public.knowledge_base_documents USING btree (kb_id);

CREATE TRIGGER update_knowledge_base_documents_updated_at BEFORE UPDATE ON public.knowledge_base_documents FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============== TABLE: public.knowledge_bases ===============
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
  brand_voice_id uuid,
  PRIMARY KEY (id)
);

ALTER TABLE public.knowledge_bases ADD CONSTRAINT knowledge_bases_brand_voice_id_fkey FOREIGN KEY (brand_voice_id) REFERENCES public.brand_voices(id) ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE public.knowledge_bases ADD CONSTRAINT knowledge_bases_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE public.knowledge_bases ADD CONSTRAINT knowledge_bases_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_knowledge_bases_brand_voice_id ON public.knowledge_bases USING btree (brand_voice_id);
CREATE INDEX idx_knowledge_bases_user_id ON public.knowledge_bases USING btree (user_id);

CREATE TRIGGER update_knowledge_bases_updated_at BEFORE UPDATE ON public.knowledge_bases FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============== TABLE: public.landing_page_analysis ===============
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
  html_content text,
  PRIMARY KEY (id)
);

ALTER TABLE public.landing_page_analysis ADD CONSTRAINT landing_page_analysis_email_id_fkey FOREIGN KEY (email_id) REFERENCES public.competitor_emails(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_landing_page_analysis_cta_url ON public.landing_page_analysis USING btree (cta_url);
CREATE INDEX idx_landing_page_analysis_email_id ON public.landing_page_analysis USING btree (email_id);

-- =============== TABLE: public.landing_page_domains ===============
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
  updated_at timestamp with time zone DEFAULT now(),
  PRIMARY KEY (id),
  CONSTRAINT landing_page_domains_domain_key UNIQUE (domain)
);

ALTER TABLE public.landing_page_domains ADD CONSTRAINT landing_page_domains_landing_page_id_fkey FOREIGN KEY (landing_page_id) REFERENCES public.landing_page_projects(id) ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE public.landing_page_domains ADD CONSTRAINT landing_page_domains_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE NO ACTION ON UPDATE NO ACTION;

CREATE TRIGGER update_landing_page_domains_updated_at BEFORE UPDATE ON public.landing_page_domains FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============== TABLE: public.landing_page_projects ===============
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
  lead_magnet_id uuid,
  form_config jsonb DEFAULT '{"fields": ["email", "first_name"], "submitText": "Download Now", "redirectUrl": null}'::jsonb,
  email_sequence_id uuid,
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
  PRIMARY KEY (id),
  CONSTRAINT landing_page_projects_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'completed'::text])))
);

ALTER TABLE public.landing_page_projects ADD CONSTRAINT landing_page_projects_email_sequence_id_fkey FOREIGN KEY (email_sequence_id) REFERENCES public.email_sequences(id) ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE public.landing_page_projects ADD CONSTRAINT landing_page_projects_lead_magnet_id_fkey FOREIGN KEY (lead_magnet_id) REFERENCES public.lead_magnet_projects(id) ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE public.landing_page_projects ADD CONSTRAINT landing_page_projects_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX landing_page_projects_custom_domain_idx ON public.landing_page_projects USING btree (custom_domain) WHERE (custom_domain IS NOT NULL);
CREATE UNIQUE INDEX landing_page_projects_slug_idx ON public.landing_page_projects USING btree (slug) WHERE (slug IS NOT NULL);

CREATE TRIGGER update_landing_page_projects_updated_at BEFORE UPDATE ON public.landing_page_projects FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============== TABLE: public.lead_magnet_projects ===============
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
  PRIMARY KEY (id),
  CONSTRAINT lead_magnet_projects_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'completed'::text, 'published'::text])))
);

ALTER TABLE public.lead_magnet_projects ADD CONSTRAINT lead_magnet_projects_email_sequence_id_fkey FOREIGN KEY (email_sequence_id) REFERENCES public.email_sequences(id) ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE public.lead_magnet_projects ADD CONSTRAINT lead_magnet_projects_landing_page_id_fkey FOREIGN KEY (landing_page_id) REFERENCES public.landing_page_projects(id) ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE public.lead_magnet_projects ADD CONSTRAINT lead_magnet_projects_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE public.lead_magnet_projects ADD CONSTRAINT lead_magnet_projects_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE NO ACTION ON UPDATE NO ACTION;

CREATE TRIGGER lead_magnet_updated_at BEFORE UPDATE ON public.lead_magnet_projects FOR EACH ROW EXECUTE FUNCTION update_lead_magnet_updated_at();

-- =============== TABLE: public.messages ===============
CREATE TABLE public.messages (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  conversation_id uuid NOT NULL,
  role text NOT NULL,
  content text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  attachments jsonb DEFAULT '[]'::jsonb,
  images jsonb DEFAULT '[]'::jsonb,
  attachment_text text,
  embedding vector(1536),
  embedding_model text,
  PRIMARY KEY (id),
  CONSTRAINT messages_role_check CHECK ((role = ANY (ARRAY['user'::text, 'assistant'::text])))
);

ALTER TABLE public.messages ADD CONSTRAINT messages_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES public.conversations(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_messages_conversation_created ON public.messages USING btree (conversation_id, created_at DESC);
CREATE INDEX idx_messages_conversation_id ON public.messages USING btree (conversation_id);
CREATE INDEX idx_messages_created_at ON public.messages USING btree (created_at);
CREATE INDEX messages_embedding_idx ON public.messages USING hnsw (embedding vector_cosine_ops);

CREATE TRIGGER check_duplicate_message BEFORE INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION prevent_duplicate_messages();
CREATE TRIGGER update_conversation_timestamp_on_message AFTER INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION update_conversation_timestamp();

-- =============== TABLE: public.morph_styles ===============
CREATE TABLE public.morph_styles (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  name text NOT NULL,
  thumbnail_url text NOT NULL,
  prompt text NOT NULL,
  is_active boolean DEFAULT true NOT NULL,
  display_order integer DEFAULT 0 NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  created_by uuid NOT NULL,
  updated_at timestamp with time zone DEFAULT now(),
  PRIMARY KEY (id)
);

ALTER TABLE public.morph_styles ADD CONSTRAINT morph_styles_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE NO ACTION ON UPDATE NO ACTION;

CREATE TRIGGER update_morph_styles_updated_at BEFORE UPDATE ON public.morph_styles FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============== TABLE: public.music_tracks ===============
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
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT unique_original_track_per_user UNIQUE (original_track_id, user_id)
);

CREATE INDEX idx_music_tracks_created_at ON public.music_tracks USING btree (created_at DESC);
CREATE INDEX idx_music_tracks_user_id ON public.music_tracks USING btree (user_id);

-- =============== TABLE: public.my_email_analysis ===============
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
  analyzed_at timestamp with time zone DEFAULT now(),
  PRIMARY KEY (id),
  CONSTRAINT my_email_analysis_my_email_id_key UNIQUE (my_email_id)
);

ALTER TABLE public.my_email_analysis ADD CONSTRAINT my_email_analysis_my_email_id_fkey FOREIGN KEY (my_email_id) REFERENCES public.my_emails(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_my_email_analysis_email ON public.my_email_analysis USING btree (my_email_id);

-- =============== TABLE: public.my_emails ===============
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
  created_at timestamp with time zone DEFAULT now(),
  PRIMARY KEY (id)
);

ALTER TABLE public.my_emails ADD CONSTRAINT my_emails_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_my_emails_analyzed ON public.my_emails USING btree (is_analyzed);
CREATE INDEX idx_my_emails_send_date ON public.my_emails USING btree (send_datetime DESC);
CREATE INDEX idx_my_emails_user ON public.my_emails USING btree (user_id);

-- =============== TABLE: public.newsletter_projects ===============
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
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id)
);

ALTER TABLE public.newsletter_projects ADD CONSTRAINT newsletter_projects_kb_id_fkey FOREIGN KEY (kb_id) REFERENCES public.knowledge_bases(id) ON DELETE SET NULL ON UPDATE NO ACTION;

CREATE INDEX idx_newsletter_projects_user_id ON public.newsletter_projects USING btree (user_id);

CREATE TRIGGER update_newsletter_projects_updated_at BEFORE UPDATE ON public.newsletter_projects FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============== TABLE: public.notifications ===============
CREATE TABLE public.notifications (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  type text NOT NULL,
  title text NOT NULL,
  message text NOT NULL,
  related_id uuid,
  is_read boolean DEFAULT false,
  created_at timestamp with time zone DEFAULT now(),
  PRIMARY KEY (id)
);

-- =============== TABLE: public.offer_emails ===============
CREATE TABLE public.offer_emails (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  offer_id uuid NOT NULL,
  email_id uuid NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  PRIMARY KEY (id),
  CONSTRAINT offer_emails_offer_id_email_id_key UNIQUE (offer_id, email_id)
);

ALTER TABLE public.offer_emails ADD CONSTRAINT offer_emails_email_id_fkey FOREIGN KEY (email_id) REFERENCES public.competitor_emails(id) ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE public.offer_emails ADD CONSTRAINT offer_emails_offer_id_fkey FOREIGN KEY (offer_id) REFERENCES public.offers(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_offer_emails_email ON public.offer_emails USING btree (email_id);
CREATE INDEX idx_offer_emails_offer ON public.offer_emails USING btree (offer_id);

-- =============== TABLE: public.offers ===============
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
  created_at timestamp with time zone DEFAULT now(),
  PRIMARY KEY (id)
);

ALTER TABLE public.offers ADD CONSTRAINT offers_competitor_id_fkey FOREIGN KEY (competitor_id) REFERENCES public.competitors(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_offers_active ON public.offers USING btree (is_active);
CREATE INDEX idx_offers_competitor ON public.offers USING btree (competitor_id);

-- =============== TABLE: public.old_users ===============
CREATE TABLE public.old_users (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  email text NOT NULL,
  is_migrated boolean DEFAULT false NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  PRIMARY KEY (id),
  CONSTRAINT old_users_email_key UNIQUE (email)
);

CREATE INDEX idx_old_users_email ON public.old_users USING btree (email);
CREATE INDEX idx_old_users_is_migrated ON public.old_users USING btree (is_migrated);

-- =============== TABLE: public.pack_items ===============
CREATE TABLE public.pack_items (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  pack_id uuid NOT NULL,
  image_id uuid NOT NULL,
  sort_order integer DEFAULT 0,
  created_at timestamp with time zone DEFAULT now(),
  PRIMARY KEY (id),
  CONSTRAINT pack_items_pack_id_image_id_key UNIQUE (pack_id, image_id)
);

ALTER TABLE public.pack_items ADD CONSTRAINT pack_items_image_id_fkey FOREIGN KEY (image_id) REFERENCES public.user_images(id) ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE public.pack_items ADD CONSTRAINT pack_items_pack_id_fkey FOREIGN KEY (pack_id) REFERENCES public.image_packs(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_pack_items_pack_id ON public.pack_items USING btree (pack_id);

-- =============== TABLE: public.password_reset_tokens ===============
CREATE TABLE public.password_reset_tokens (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  email text NOT NULL,
  token text NOT NULL,
  expires_at timestamp with time zone,
  used_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT password_reset_tokens_token_key UNIQUE (token)
);

CREATE INDEX idx_password_reset_tokens_token ON public.password_reset_tokens USING btree (token);

-- =============== TABLE: public.pending_music_jobs ===============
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
  expires_at timestamp with time zone DEFAULT (now() + '24:00:00'::interval) NOT NULL,
  PRIMARY KEY (id)
);

CREATE INDEX idx_pending_music_jobs_user_status ON public.pending_music_jobs USING btree (user_id, status);

CREATE TRIGGER update_pending_music_jobs_updated_at BEFORE UPDATE ON public.pending_music_jobs FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============== TABLE: public.pending_video_jobs ===============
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
  status_url text,
  PRIMARY KEY (id)
);

CREATE INDEX idx_pending_video_jobs_request_id ON public.pending_video_jobs USING btree (request_id);
CREATE INDEX idx_pending_video_jobs_status ON public.pending_video_jobs USING btree (status);
CREATE INDEX idx_pending_video_jobs_task_id ON public.pending_video_jobs USING btree (task_id);
CREATE INDEX idx_pending_video_jobs_user_id ON public.pending_video_jobs USING btree (user_id);
CREATE INDEX idx_pending_video_jobs_user_status ON public.pending_video_jobs USING btree (user_id, status, created_at DESC);

CREATE TRIGGER update_pending_video_jobs_updated_at BEFORE UPDATE ON public.pending_video_jobs FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============== TABLE: public.persona_projects ===============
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
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id)
);

ALTER TABLE public.persona_projects ADD CONSTRAINT persona_projects_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

-- =============== TABLE: public.post_comments ===============
CREATE TABLE public.post_comments (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  post_id uuid NOT NULL,
  user_id uuid NOT NULL,
  content text NOT NULL,
  parent_comment_id uuid,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id)
);

ALTER TABLE public.post_comments ADD CONSTRAINT post_comments_parent_comment_id_fkey FOREIGN KEY (parent_comment_id) REFERENCES public.post_comments(id) ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE public.post_comments ADD CONSTRAINT post_comments_post_id_fkey FOREIGN KEY (post_id) REFERENCES public.community_posts(id) ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE public.post_comments ADD CONSTRAINT post_comments_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE TRIGGER tr_award_xp_post_comment AFTER INSERT ON public.post_comments FOR EACH ROW EXECUTE FUNCTION award_xp_on_post_comment();

-- =============== TABLE: public.post_reactions ===============
CREATE TABLE public.post_reactions (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  post_id uuid NOT NULL,
  user_id uuid NOT NULL,
  reaction_type text DEFAULT 'like'::text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT post_reactions_post_id_user_id_key UNIQUE (post_id, user_id)
);

ALTER TABLE public.post_reactions ADD CONSTRAINT post_reactions_post_id_fkey FOREIGN KEY (post_id) REFERENCES public.community_posts(id) ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE public.post_reactions ADD CONSTRAINT post_reactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_post_reactions_post ON public.post_reactions USING btree (post_id);

-- =============== TABLE: public.profiles ===============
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
  signup_source text DEFAULT 'standard'::text,
  PRIMARY KEY (id)
);

CREATE INDEX idx_profiles_signup_source ON public.profiles USING btree (signup_source);

CREATE TRIGGER on_profile_created AFTER INSERT ON public.profiles FOR EACH ROW EXECUTE FUNCTION process_invite_code_on_signup();

-- =============== TABLE: public.prompt_comments ===============
CREATE TABLE public.prompt_comments (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  prompt_id uuid NOT NULL,
  user_id uuid NOT NULL,
  content text NOT NULL,
  parent_comment_id uuid,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id)
);

ALTER TABLE public.prompt_comments ADD CONSTRAINT prompt_comments_parent_comment_id_fkey FOREIGN KEY (parent_comment_id) REFERENCES public.prompt_comments(id) ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE public.prompt_comments ADD CONSTRAINT prompt_comments_prompt_id_fkey FOREIGN KEY (prompt_id) REFERENCES public.prompts(id) ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE public.prompt_comments ADD CONSTRAINT prompt_comments_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_prompt_comments_prompt ON public.prompt_comments USING btree (prompt_id, created_at);

CREATE TRIGGER tr_award_xp_prompt_comment AFTER INSERT ON public.prompt_comments FOR EACH ROW EXECUTE FUNCTION award_xp_on_prompt_comment();

-- =============== TABLE: public.prompt_ratings ===============
CREATE TABLE public.prompt_ratings (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  prompt_id uuid NOT NULL,
  user_id uuid NOT NULL,
  rating integer NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  PRIMARY KEY (id),
  CONSTRAINT prompt_ratings_prompt_id_user_id_key UNIQUE (prompt_id, user_id),
  CONSTRAINT prompt_ratings_rating_check CHECK (((rating >= 1) AND (rating <= 5)))
);

ALTER TABLE public.prompt_ratings ADD CONSTRAINT prompt_ratings_prompt_id_fkey FOREIGN KEY (prompt_id) REFERENCES public.prompts(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE TRIGGER tr_award_xp_rating_received AFTER INSERT ON public.prompt_ratings FOR EACH ROW EXECUTE FUNCTION award_xp_on_rating_received();
CREATE TRIGGER update_prompt_ratings_trigger AFTER INSERT OR DELETE OR UPDATE ON public.prompt_ratings FOR EACH ROW EXECUTE FUNCTION update_prompt_ratings();

-- =============== TABLE: public.prompts ===============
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
  average_rating numeric(3,2) DEFAULT 
CASE
    WHEN (rating_count > 0) THEN round(((rating_sum)::numeric / (rating_count)::numeric), 2)
    ELSE (0)::numeric
END,
  copy_count integer DEFAULT 0 NOT NULL,
  workspace_id uuid,
  PRIMARY KEY (id),
  CONSTRAINT prompts_share_slug_key UNIQUE (share_slug),
  CONSTRAINT prompts_complexity_level_check CHECK ((complexity_level = ANY (ARRAY['low'::text, 'medium'::text, 'high'::text])))
);

ALTER TABLE public.prompts ADD CONSTRAINT prompts_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE public.prompts ADD CONSTRAINT prompts_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE SET NULL ON UPDATE NO ACTION;

CREATE INDEX idx_prompts_average_rating ON public.prompts USING btree (average_rating DESC);
CREATE INDEX idx_prompts_copy_count ON public.prompts USING btree (copy_count DESC);
CREATE INDEX idx_prompts_created_at ON public.prompts USING btree (created_at DESC);
CREATE INDEX idx_prompts_rating_count ON public.prompts USING btree (rating_count DESC);
CREATE INDEX idx_prompts_share_slug ON public.prompts USING btree (share_slug) WHERE (share_slug IS NOT NULL);
CREATE INDEX idx_prompts_user_id ON public.prompts USING btree (user_id);
CREATE INDEX idx_prompts_workspace ON public.prompts USING btree (workspace_id);

CREATE TRIGGER tr_award_xp_prompt_shared AFTER INSERT ON public.prompts FOR EACH ROW EXECUTE FUNCTION award_xp_on_prompt_shared();

-- =============== TABLE: public.recommendations_given ===============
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
  created_at timestamp with time zone DEFAULT now(),
  PRIMARY KEY (id)
);

ALTER TABLE public.recommendations_given ADD CONSTRAINT recommendations_given_competitor_example_email_id_fkey FOREIGN KEY (competitor_example_email_id) REFERENCES public.competitor_emails(id) ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE public.recommendations_given ADD CONSTRAINT recommendations_given_my_email_id_fkey FOREIGN KEY (my_email_id) REFERENCES public.my_emails(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_recommendations_my_email ON public.recommendations_given USING btree (my_email_id);
CREATE INDEX idx_recommendations_status ON public.recommendations_given USING btree (status);

-- =============== TABLE: public.remembered_messages ===============
CREATE TABLE public.remembered_messages (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  message_id uuid NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT remembered_messages_user_id_message_id_key UNIQUE (user_id, message_id)
);

ALTER TABLE public.remembered_messages ADD CONSTRAINT remembered_messages_message_id_fkey FOREIGN KEY (message_id) REFERENCES public.messages(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_remembered_messages_user_id ON public.remembered_messages USING btree (user_id);

-- =============== TABLE: public.scraper_projects ===============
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
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id)
);

CREATE INDEX idx_scraper_projects_user_id ON public.scraper_projects USING btree (user_id);

CREATE TRIGGER update_scraper_projects_updated_at BEFORE UPDATE ON public.scraper_projects FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============== TABLE: public.sequence_emails ===============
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
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT sequence_emails_sequence_id_step_order_key UNIQUE (sequence_id, step_order)
);

ALTER TABLE public.sequence_emails ADD CONSTRAINT sequence_emails_email_project_id_fkey FOREIGN KEY (email_project_id) REFERENCES public.email_projects(id) ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE public.sequence_emails ADD CONSTRAINT sequence_emails_sequence_id_fkey FOREIGN KEY (sequence_id) REFERENCES public.email_sequences(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_sequence_emails_sequence_id ON public.sequence_emails USING btree (sequence_id);
CREATE INDEX idx_sequence_emails_step_order ON public.sequence_emails USING btree (sequence_id, step_order);

CREATE TRIGGER update_sequence_emails_updated_at BEFORE UPDATE ON public.sequence_emails FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============== TABLE: public.suggestion_comments ===============
CREATE TABLE public.suggestion_comments (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  suggestion_id uuid NOT NULL,
  user_id uuid NOT NULL,
  message text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id)
);

ALTER TABLE public.suggestion_comments ADD CONSTRAINT suggestion_comments_suggestion_id_fkey FOREIGN KEY (suggestion_id) REFERENCES public.suggestions(id) ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE public.suggestion_comments ADD CONSTRAINT suggestion_comments_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_suggestion_comments_created_at ON public.suggestion_comments USING btree (created_at DESC);
CREATE INDEX idx_suggestion_comments_suggestion_id ON public.suggestion_comments USING btree (suggestion_id);

CREATE TRIGGER trigger_notify_user_on_admin_comment AFTER INSERT ON public.suggestion_comments FOR EACH ROW EXECUTE FUNCTION notify_user_on_admin_comment();

-- =============== TABLE: public.suggestions ===============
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
  admin_notes text,
  PRIMARY KEY (id)
);

ALTER TABLE public.suggestions ADD CONSTRAINT suggestions_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES auth.users(id) ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE public.suggestions ADD CONSTRAINT suggestions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_suggestions_created_at ON public.suggestions USING btree (created_at DESC);
CREATE INDEX idx_suggestions_status ON public.suggestions USING btree (status);
CREATE INDEX idx_suggestions_user_id ON public.suggestions USING btree (user_id);

CREATE TRIGGER on_suggestion_completed AFTER UPDATE ON public.suggestions FOR EACH ROW EXECUTE FUNCTION notify_suggestion_completed();

-- =============== TABLE: public.tool_conversations ===============
CREATE TABLE public.tool_conversations (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  tool_id uuid NOT NULL,
  title text DEFAULT 'New Session'::text,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  PRIMARY KEY (id)
);

ALTER TABLE public.tool_conversations ADD CONSTRAINT tool_conversations_tool_id_fkey FOREIGN KEY (tool_id) REFERENCES public.tools(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_tool_conversations_user_tool ON public.tool_conversations USING btree (user_id, tool_id);

CREATE TRIGGER update_tool_conversations_updated_at BEFORE UPDATE ON public.tool_conversations FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============== TABLE: public.tool_messages ===============
CREATE TABLE public.tool_messages (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  conversation_id uuid NOT NULL,
  role text NOT NULL,
  content text NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  PRIMARY KEY (id),
  CONSTRAINT tool_messages_role_check CHECK ((role = ANY (ARRAY['user'::text, 'assistant'::text])))
);

ALTER TABLE public.tool_messages ADD CONSTRAINT tool_messages_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES public.tool_conversations(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_tool_messages_conversation ON public.tool_messages USING btree (conversation_id);

-- =============== TABLE: public.tools ===============
CREATE TABLE public.tools (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  title text NOT NULL,
  image_url text,
  system_prompt text NOT NULL,
  created_by uuid,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  is_active boolean DEFAULT true NOT NULL,
  description text,
  PRIMARY KEY (id)
);

ALTER TABLE public.tools ADD CONSTRAINT tools_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE NO ACTION ON UPDATE NO ACTION;

CREATE TRIGGER update_tools_updated_at BEFORE UPDATE ON public.tools FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============== TABLE: public.top_prompts ===============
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
  PRIMARY KEY (id),
  CONSTRAINT top_prompts_complexity_level_check CHECK ((complexity_level = ANY (ARRAY['low'::text, 'medium'::text, 'high'::text])))
);

ALTER TABLE public.top_prompts ADD CONSTRAINT top_prompts_created_by_admin_id_fkey FOREIGN KEY (created_by_admin_id) REFERENCES public.profiles(id) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- =============== TABLE: public.trained_loras ===============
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
  thumbnail_url text,
  PRIMARY KEY (id)
);

ALTER TABLE public.trained_loras ADD CONSTRAINT trained_loras_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE public.trained_loras ADD CONSTRAINT trained_loras_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE SET NULL ON UPDATE NO ACTION;

CREATE INDEX idx_trained_loras_workspace ON public.trained_loras USING btree (workspace_id);

-- =============== TABLE: public.usage_logs ===============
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
  estimated_cost_usd numeric(10,6) DEFAULT 0,
  PRIMARY KEY (id)
);

ALTER TABLE public.usage_logs ADD CONSTRAINT usage_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_usage_logs_cost ON public.usage_logs USING btree (estimated_cost_usd DESC);
CREATE INDEX idx_usage_logs_created_at ON public.usage_logs USING btree (created_at);
CREATE INDEX idx_usage_logs_feature_type ON public.usage_logs USING btree (feature_type);
CREATE INDEX idx_usage_logs_model ON public.usage_logs USING btree (model_used);
CREATE INDEX idx_usage_logs_user_created ON public.usage_logs USING btree (user_id, created_at DESC);
CREATE INDEX idx_usage_logs_user_feature_date ON public.usage_logs USING btree (user_id, feature_type, created_at DESC);
CREATE INDEX idx_usage_logs_user_id ON public.usage_logs USING btree (user_id);

-- =============== TABLE: public.user_badges ===============
CREATE TABLE public.user_badges (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  badge_id uuid NOT NULL,
  earned_at timestamp with time zone DEFAULT now() NOT NULL,
  notified boolean DEFAULT false NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT user_badges_user_id_badge_id_key UNIQUE (user_id, badge_id)
);

ALTER TABLE public.user_badges ADD CONSTRAINT user_badges_badge_id_fkey FOREIGN KEY (badge_id) REFERENCES public.badges(id) ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE public.user_badges ADD CONSTRAINT user_badges_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_user_badges_user_id ON public.user_badges USING btree (user_id);

-- =============== TABLE: public.user_comparison_settings ===============
CREATE TABLE public.user_comparison_settings (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  comparison_enabled boolean DEFAULT false,
  selected_competitor_ids jsonb,
  my_email_ingest_method text,
  my_email_address text,
  api_connection_data jsonb,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  PRIMARY KEY (id),
  CONSTRAINT user_comparison_settings_user_id_key UNIQUE (user_id)
);

ALTER TABLE public.user_comparison_settings ADD CONSTRAINT user_comparison_settings_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE UNIQUE INDEX idx_user_comparison_settings_email ON public.user_comparison_settings USING btree (my_email_address) WHERE (my_email_address IS NOT NULL);
CREATE INDEX idx_user_comparison_settings_user ON public.user_comparison_settings USING btree (user_id);

-- =============== TABLE: public.user_connected_accounts ===============
CREATE TABLE public.user_connected_accounts (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  profile_id text NOT NULL,
  platform text NOT NULL,
  account_id text NOT NULL,
  username text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT user_connected_accounts_user_id_platform_account_id_key UNIQUE (user_id, platform, account_id)
);

ALTER TABLE public.user_connected_accounts ADD CONSTRAINT user_connected_accounts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

-- =============== TABLE: public.user_follows ===============
CREATE TABLE public.user_follows (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  follower_id uuid NOT NULL,
  following_id uuid NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT user_follows_follower_id_following_id_key UNIQUE (follower_id, following_id),
  CONSTRAINT user_follows_check CHECK ((follower_id <> following_id))
);

ALTER TABLE public.user_follows ADD CONSTRAINT user_follows_follower_id_fkey FOREIGN KEY (follower_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE public.user_follows ADD CONSTRAINT user_follows_following_id_fkey FOREIGN KEY (following_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_user_follows_follower ON public.user_follows USING btree (follower_id);
CREATE INDEX idx_user_follows_following ON public.user_follows USING btree (following_id);

CREATE TRIGGER tr_award_xp_follower_gained AFTER INSERT ON public.user_follows FOR EACH ROW EXECUTE FUNCTION award_xp_on_follower_gained();

-- =============== TABLE: public.user_gamma_plans ===============
CREATE TABLE public.user_gamma_plans (
  user_id uuid NOT NULL,
  plan_type character varying DEFAULT 'free'::character varying NOT NULL,
  monthly_limit integer DEFAULT 10 NOT NULL,
  current_month_usage integer DEFAULT 0 NOT NULL,
  last_reset_date date DEFAULT CURRENT_DATE NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (user_id)
);

-- =============== TABLE: public.user_goals ===============
CREATE TABLE public.user_goals (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  metric_name text NOT NULL,
  current_score integer NOT NULL,
  target_score integer NOT NULL,
  target_date date,
  status text DEFAULT 'active'::text,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  PRIMARY KEY (id)
);

ALTER TABLE public.user_goals ADD CONSTRAINT user_goals_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_user_goals_status ON public.user_goals USING btree (status);
CREATE INDEX idx_user_goals_user ON public.user_goals USING btree (user_id);

-- =============== TABLE: public.user_images ===============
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
  PRIMARY KEY (id),
  CONSTRAINT user_images_share_slug_key UNIQUE (share_slug)
);

ALTER TABLE public.user_images ADD CONSTRAINT user_images_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE public.user_images ADD CONSTRAINT user_images_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE SET NULL ON UPDATE NO ACTION;

CREATE INDEX idx_user_images_base64_pending ON public.user_images USING btree (created_at) WHERE (image_url ~~ 'data:%'::text);
CREATE INDEX idx_user_images_is_public ON public.user_images USING btree (is_public);
CREATE INDEX idx_user_images_user_created ON public.user_images USING btree (user_id, created_at DESC);
CREATE INDEX idx_user_images_user_id ON public.user_images USING btree (user_id);
CREATE INDEX idx_user_images_workspace ON public.user_images USING btree (workspace_id);

CREATE TRIGGER update_user_images_updated_at BEFORE UPDATE ON public.user_images FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============== TABLE: public.user_images_base64_backup ===============
CREATE TABLE public.user_images_base64_backup (
  id uuid NOT NULL,
  user_id uuid NOT NULL,
  image_url text NOT NULL,
  backed_up_at timestamp with time zone DEFAULT now() NOT NULL,
  migrated_at timestamp with time zone,
  new_url text,
  PRIMARY KEY (id)
);

CREATE INDEX idx_user_images_base64_backup_user ON public.user_images_base64_backup USING btree (user_id);

-- =============== TABLE: public.user_integrations ===============
CREATE TABLE public.user_integrations (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  integration_type text NOT NULL,
  ghl_webhook_url text,
  ghl_location_id text,
  is_active boolean DEFAULT true,
  auto_sync_enabled boolean DEFAULT false,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  PRIMARY KEY (id),
  CONSTRAINT user_integrations_user_id_integration_type_key UNIQUE (user_id, integration_type)
);

ALTER TABLE public.user_integrations ADD CONSTRAINT user_integrations_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE NO ACTION ON UPDATE NO ACTION;

CREATE TRIGGER update_user_integrations_updated_at BEFORE UPDATE ON public.user_integrations FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============== TABLE: public.user_late_profiles ===============
CREATE TABLE public.user_late_profiles (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  late_profile_id text NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  PRIMARY KEY (id),
  CONSTRAINT user_late_profiles_user_id_key UNIQUE (user_id)
);

ALTER TABLE public.user_late_profiles ADD CONSTRAINT user_late_profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE TRIGGER update_user_late_profiles_updated_at BEFORE UPDATE ON public.user_late_profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============== TABLE: public.user_roles ===============
CREATE TABLE public.user_roles (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  role app_role NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  PRIMARY KEY (id),
  CONSTRAINT user_roles_user_id_role_key UNIQUE (user_id, role)
);

ALTER TABLE public.user_roles ADD CONSTRAINT user_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_user_roles_user_role ON public.user_roles USING btree (user_id, role);

CREATE TRIGGER trigger_auto_create_kb_on_role_grant AFTER INSERT ON public.user_roles FOR EACH ROW EXECUTE FUNCTION auto_create_kb_on_role_grant();

-- =============== TABLE: public.user_scheduled_posts ===============
CREATE TABLE public.user_scheduled_posts (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  late_post_id text NOT NULL,
  content_preview text,
  scheduled_for timestamp with time zone,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT user_scheduled_posts_late_post_id_key UNIQUE (late_post_id)
);

-- =============== TABLE: public.user_streaks ===============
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
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT user_streaks_user_id_key UNIQUE (user_id)
);

ALTER TABLE public.user_streaks ADD CONSTRAINT user_streaks_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_user_streaks_current ON public.user_streaks USING btree (current_streak DESC);
CREATE INDEX idx_user_streaks_user_id ON public.user_streaks USING btree (user_id);

-- =============== TABLE: public.user_subscriptions ===============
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
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT user_subscriptions_stripe_subscription_id_key UNIQUE (stripe_subscription_id)
);

CREATE UNIQUE INDEX idx_user_subscriptions_user_status ON public.user_subscriptions USING btree (user_id, status) WHERE (status = 'active'::text);

CREATE TRIGGER update_user_subscriptions_updated_at BEFORE UPDATE ON public.user_subscriptions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============== TABLE: public.user_video_plans ===============
CREATE TABLE public.user_video_plans (
  user_id uuid NOT NULL,
  plan_type text DEFAULT 'free'::text NOT NULL,
  monthly_limit integer DEFAULT 10 NOT NULL,
  current_month_usage integer DEFAULT 0 NOT NULL,
  last_reset_date date DEFAULT (date_trunc('month'::text, (CURRENT_DATE)::timestamp with time zone))::date NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (user_id)
);

ALTER TABLE public.user_video_plans ADD CONSTRAINT user_video_plans_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_user_video_plans_user_id ON public.user_video_plans USING btree (user_id);

-- =============== TABLE: public.user_videos ===============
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
  PRIMARY KEY (id),
  CONSTRAINT user_videos_share_slug_key UNIQUE (share_slug)
);

CREATE INDEX idx_user_videos_created_at ON public.user_videos USING btree (created_at DESC);
CREATE INDEX idx_user_videos_user_created ON public.user_videos USING btree (user_id, created_at DESC);
CREATE INDEX idx_user_videos_user_id ON public.user_videos USING btree (user_id);

-- =============== TABLE: public.user_xp ===============
CREATE TABLE public.user_xp (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  current_xp integer DEFAULT 0 NOT NULL,
  current_level integer DEFAULT 1 NOT NULL,
  total_xp_earned integer DEFAULT 0 NOT NULL,
  rank_name text DEFAULT 'Novice'::text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT user_xp_user_id_key UNIQUE (user_id)
);

ALTER TABLE public.user_xp ADD CONSTRAINT user_xp_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_user_xp_level ON public.user_xp USING btree (current_level DESC);
CREATE INDEX idx_user_xp_user_id ON public.user_xp USING btree (user_id);

-- =============== TABLE: public.vsl_projects ===============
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
  include_sections jsonb,
  PRIMARY KEY (id),
  CONSTRAINT vsl_projects_share_slug_key UNIQUE (share_slug)
);

CREATE TRIGGER update_vsl_projects_updated_at BEFORE UPDATE ON public.vsl_projects FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============== TABLE: public.waitlist ===============
CREATE TABLE public.waitlist (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  email text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT waitlist_email_key UNIQUE (email)
);

CREATE INDEX idx_waitlist_email ON public.waitlist USING btree (email);

-- =============== TABLE: public.workspace_invites ===============
CREATE TABLE public.workspace_invites (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  workspace_id uuid NOT NULL,
  email text NOT NULL,
  invited_by uuid NOT NULL,
  status text DEFAULT 'pending'::text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  expires_at timestamp with time zone DEFAULT (now() + '7 days'::interval) NOT NULL,
  PRIMARY KEY (id)
);

ALTER TABLE public.workspace_invites ADD CONSTRAINT workspace_invites_invited_by_fkey FOREIGN KEY (invited_by) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE public.workspace_invites ADD CONSTRAINT workspace_invites_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_workspace_invites_email ON public.workspace_invites USING btree (email);
CREATE INDEX idx_workspace_invites_workspace ON public.workspace_invites USING btree (workspace_id);

-- =============== TABLE: public.workspace_members ===============
CREATE TABLE public.workspace_members (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  workspace_id uuid NOT NULL,
  user_id uuid NOT NULL,
  role text DEFAULT 'member'::text NOT NULL,
  joined_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT workspace_members_workspace_id_user_id_key UNIQUE (workspace_id, user_id)
);

ALTER TABLE public.workspace_members ADD CONSTRAINT workspace_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE public.workspace_members ADD CONSTRAINT workspace_members_workspace_id_fkey FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_workspace_members_user ON public.workspace_members USING btree (user_id);
CREATE INDEX idx_workspace_members_workspace ON public.workspace_members USING btree (workspace_id);

-- =============== TABLE: public.workspaces ===============
CREATE TABLE public.workspaces (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  name text NOT NULL,
  owner_id uuid NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id)
);

ALTER TABLE public.workspaces ADD CONSTRAINT workspaces_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE TRIGGER add_owner_as_member_trigger AFTER INSERT ON public.workspaces FOR EACH ROW EXECUTE FUNCTION add_owner_as_member();
CREATE TRIGGER update_workspaces_updated_at BEFORE UPDATE ON public.workspaces FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============== TABLE: public.xp_transactions ===============
CREATE TABLE public.xp_transactions (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  amount integer NOT NULL,
  source_type text NOT NULL,
  source_id uuid,
  multiplier numeric(3,2) DEFAULT 1.0 NOT NULL,
  description text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY (id)
);

ALTER TABLE public.xp_transactions ADD CONSTRAINT xp_transactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX idx_xp_transactions_created_at ON public.xp_transactions USING btree (created_at DESC);
CREATE INDEX idx_xp_transactions_user_id ON public.xp_transactions USING btree (user_id);

-- =============== TABLE: public.youtube_script_projects ===============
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
  PRIMARY KEY (id),
  CONSTRAINT youtube_script_projects_script_type_check CHECK ((script_type = ANY (ARRAY['shorts'::text, 'long_form'::text, 'live'::text])))
);

ALTER TABLE public.youtube_script_projects ADD CONSTRAINT youtube_script_projects_brand_voice_id_fkey FOREIGN KEY (brand_voice_id) REFERENCES public.brand_voices(id) ON DELETE SET NULL ON UPDATE NO ACTION;

CREATE TRIGGER update_youtube_script_projects_updated_at BEFORE UPDATE ON public.youtube_script_projects FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

