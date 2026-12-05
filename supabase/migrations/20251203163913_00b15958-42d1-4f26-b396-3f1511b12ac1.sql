-- Create youtube_script_projects table
CREATE TABLE youtube_script_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  project_name TEXT NOT NULL,
  
  -- News source
  news_article_title TEXT,
  news_article_url TEXT,
  news_article_summary TEXT,
  news_source TEXT,
  news_published_at TIMESTAMPTZ,
  
  -- Script settings
  script_type TEXT NOT NULL CHECK (script_type IN ('shorts', 'long_form', 'live')),
  niche TEXT NOT NULL,
  angle TEXT,
  target_duration TEXT,
  
  -- Brand voice integration
  brand_voice_id UUID REFERENCES brand_voices(id) ON DELETE SET NULL,
  
  -- Generated content
  generated_script TEXT,
  generated_hooks TEXT[],
  thumbnail_ideas TEXT[],
  seo_tags TEXT[],
  
  -- Metadata
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE youtube_script_projects ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Users can view their own youtube script projects"
  ON youtube_script_projects FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own youtube script projects"
  ON youtube_script_projects FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own youtube script projects"
  ON youtube_script_projects FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own youtube script projects"
  ON youtube_script_projects FOR DELETE
  USING (auth.uid() = user_id);

-- Service role policy
CREATE POLICY "Service role can insert youtube_script_projects"
  ON youtube_script_projects FOR INSERT
  WITH CHECK (true);

-- Create updated_at trigger
CREATE TRIGGER update_youtube_script_projects_updated_at
  BEFORE UPDATE ON youtube_script_projects
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();