
CREATE TABLE public.content_calendar_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  project_name TEXT NOT NULL,
  business_name TEXT NOT NULL,
  industry TEXT NOT NULL DEFAULT '',
  target_audience TEXT NOT NULL DEFAULT '',
  main_offering TEXT NOT NULL DEFAULT '',
  unique_value TEXT NOT NULL DEFAULT '',
  brand_voice TEXT NOT NULL DEFAULT '',
  primary_goal TEXT NOT NULL DEFAULT '',
  knowledge_base TEXT,
  platform TEXT NOT NULL DEFAULT '',
  late_profile_id TEXT,
  auto_schedule_enabled BOOLEAN NOT NULL DEFAULT false,
  use_queue BOOLEAN NOT NULL DEFAULT false,
  brand_voice_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.content_calendar_projects ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own calendar projects"
  ON public.content_calendar_projects FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own calendar projects"
  ON public.content_calendar_projects FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own calendar projects"
  ON public.content_calendar_projects FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own calendar projects"
  ON public.content_calendar_projects FOR DELETE
  USING (auth.uid() = user_id);

CREATE TRIGGER update_content_calendar_projects_updated_at
  BEFORE UPDATE ON public.content_calendar_projects
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_content_calendar_projects_user ON public.content_calendar_projects(user_id);
