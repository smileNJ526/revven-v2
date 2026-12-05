-- Funnel Blueprint Projects table
CREATE TABLE funnel_blueprint_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  
  -- Project Metadata
  name TEXT NOT NULL,
  business_name TEXT,
  industry TEXT,
  target_market TEXT,
  
  -- Competitor Selection (multi-select)
  selected_competitor_ids UUID[] DEFAULT '{}',
  
  -- Blueprint Status
  status TEXT DEFAULT 'draft', -- draft, analyzing, completed
  
  -- Generated Blueprint Data
  blueprint_data JSONB,
  executive_summary TEXT,
  
  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Funnel Blueprint Sections table (modular blueprint components)
CREATE TABLE funnel_blueprint_sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES funnel_blueprint_projects(id) ON DELETE CASCADE,
  
  -- Section Info
  section_type TEXT NOT NULL, -- funnel_structure, pricing_strategy, conversion_tactics, messaging_framework, tech_stack, implementation_timeline
  section_order INTEGER NOT NULL,
  
  -- Content
  title TEXT NOT NULL,
  content JSONB NOT NULL,
  insights TEXT[],
  recommendations TEXT[],
  
  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX idx_funnel_blueprint_projects_user_id ON funnel_blueprint_projects(user_id);
CREATE INDEX idx_funnel_blueprint_projects_status ON funnel_blueprint_projects(status);
CREATE INDEX idx_funnel_blueprint_sections_project_id ON funnel_blueprint_sections(project_id);
CREATE INDEX idx_funnel_blueprint_sections_type ON funnel_blueprint_sections(section_type);

-- Enable RLS
ALTER TABLE funnel_blueprint_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE funnel_blueprint_sections ENABLE ROW LEVEL SECURITY;

-- RLS Policies for funnel_blueprint_projects
CREATE POLICY "Users can view their own blueprint projects"
  ON funnel_blueprint_projects FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own blueprint projects"
  ON funnel_blueprint_projects FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own blueprint projects"
  ON funnel_blueprint_projects FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own blueprint projects"
  ON funnel_blueprint_projects FOR DELETE
  USING (auth.uid() = user_id);

-- RLS Policies for funnel_blueprint_sections
CREATE POLICY "Users can view sections of their blueprint projects"
  ON funnel_blueprint_sections FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM funnel_blueprint_projects
      WHERE funnel_blueprint_projects.id = funnel_blueprint_sections.project_id
      AND funnel_blueprint_projects.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can create sections for their blueprint projects"
  ON funnel_blueprint_sections FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM funnel_blueprint_projects
      WHERE funnel_blueprint_projects.id = funnel_blueprint_sections.project_id
      AND funnel_blueprint_projects.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update sections of their blueprint projects"
  ON funnel_blueprint_sections FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM funnel_blueprint_projects
      WHERE funnel_blueprint_projects.id = funnel_blueprint_sections.project_id
      AND funnel_blueprint_projects.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete sections of their blueprint projects"
  ON funnel_blueprint_sections FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM funnel_blueprint_projects
      WHERE funnel_blueprint_projects.id = funnel_blueprint_sections.project_id
      AND funnel_blueprint_projects.user_id = auth.uid()
    )
  );