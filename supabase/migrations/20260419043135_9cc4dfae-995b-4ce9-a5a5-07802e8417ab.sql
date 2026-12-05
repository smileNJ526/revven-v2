CREATE INDEX IF NOT EXISTS idx_messages_conversation_created
  ON public.messages (conversation_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_prompts_user_id
  ON public.prompts (user_id);
CREATE INDEX IF NOT EXISTS idx_prompts_created_at
  ON public.prompts (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_knowledge_bases_user_id
  ON public.knowledge_bases (user_id);

CREATE INDEX IF NOT EXISTS idx_kb_documents_kb_id
  ON public.knowledge_base_documents (kb_id);

CREATE INDEX IF NOT EXISTS idx_gamma_generations_user_id
  ON public.gamma_generations (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_user_roles_user_role
  ON public.user_roles (user_id, role);

CREATE INDEX IF NOT EXISTS idx_conversations_user_active
  ON public.conversations (user_id, updated_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_coloring_book_user_id
  ON public.coloring_book_projects (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ebook_projects_user_id
  ON public.ebook_projects (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_content_calendars_user_id
  ON public.content_calendars (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_content_calendars_project_id
  ON public.content_calendars (project_id);

CREATE INDEX IF NOT EXISTS idx_user_images_user_created
  ON public.user_images (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_competitor_emails_competitor
  ON public.competitor_emails (competitor_id, send_datetime DESC);

CREATE INDEX IF NOT EXISTS idx_usage_logs_user_feature_date
  ON public.usage_logs (user_id, feature_type, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_chat_memory_user_id
  ON public.chat_memory (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_user_videos_user_created
  ON public.user_videos (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_pending_video_jobs_user_status
  ON public.pending_video_jobs (user_id, status, created_at DESC);