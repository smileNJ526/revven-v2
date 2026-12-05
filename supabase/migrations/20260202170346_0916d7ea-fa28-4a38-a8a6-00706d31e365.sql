-- =====================================================
-- Migration: Create scraper_projects and newsletter_projects tables
-- Purpose: Migrate localStorage project data to database storage
-- =====================================================

-- Create scraper_projects table
CREATE TABLE public.scraper_projects (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  project_name TEXT NOT NULL,
  default_format TEXT NOT NULL DEFAULT 'Markdown',
  extract_main_content BOOLEAN NOT NULL DEFAULT true,
  include_screenshots BOOLEAN NOT NULL DEFAULT false,
  text_only BOOLEAN NOT NULL DEFAULT false,
  saved_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  ai_analysis_enabled BOOLEAN NOT NULL DEFAULT false,
  analysis_instructions TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create newsletter_projects table
CREATE TABLE public.newsletter_projects (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  project_name TEXT NOT NULL,
  newsletter_name TEXT NOT NULL,
  industry TEXT NOT NULL,
  target_audience TEXT NOT NULL,
  tone TEXT NOT NULL DEFAULT 'Professional',
  default_articles INTEGER NOT NULL DEFAULT 5,
  default_date_range TEXT NOT NULL DEFAULT 'Last Week',
  brand_context TEXT,
  kb_id UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security on both tables
ALTER TABLE public.scraper_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_projects ENABLE ROW LEVEL SECURITY;

-- RLS Policies for scraper_projects
CREATE POLICY "Users can view their own scraper projects"
  ON public.scraper_projects
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own scraper projects"
  ON public.scraper_projects
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own scraper projects"
  ON public.scraper_projects
  FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own scraper projects"
  ON public.scraper_projects
  FOR DELETE
  USING (auth.uid() = user_id);

-- RLS Policies for newsletter_projects
CREATE POLICY "Users can view their own newsletter projects"
  ON public.newsletter_projects
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own newsletter projects"
  ON public.newsletter_projects
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own newsletter projects"
  ON public.newsletter_projects
  FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own newsletter projects"
  ON public.newsletter_projects
  FOR DELETE
  USING (auth.uid() = user_id);

-- Add updated_at triggers
CREATE TRIGGER update_scraper_projects_updated_at
  BEFORE UPDATE ON public.scraper_projects
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_newsletter_projects_updated_at
  BEFORE UPDATE ON public.newsletter_projects
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Add indexes for faster lookups
CREATE INDEX idx_scraper_projects_user_id ON public.scraper_projects(user_id);
CREATE INDEX idx_newsletter_projects_user_id ON public.newsletter_projects(user_id);

-- Add foreign key reference to knowledge_bases for newsletter_projects
ALTER TABLE public.newsletter_projects
  ADD CONSTRAINT newsletter_projects_kb_id_fkey
  FOREIGN KEY (kb_id) REFERENCES public.knowledge_bases(id) ON DELETE SET NULL;