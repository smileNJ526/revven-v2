-- Phase 1: Create lead_magnet_projects table
CREATE TABLE lead_magnet_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users NOT NULL,
  workspace_id uuid REFERENCES workspaces,
  
  -- Template & Language
  industry_template_id text,
  language_code text DEFAULT 'en-US',
  
  -- Business Context
  business_name text,
  industry text,
  ideal_customer text,
  main_problem text,
  customer_journey text,
  preferred_type text,
  
  -- Generated Content
  title text NOT NULL,
  structured_content jsonb NOT NULL,
  cover_image_url text,
  pdf_url text,
  
  -- Status
  status text DEFAULT 'draft' CHECK (status IN ('draft', 'completed', 'published')),
  
  -- Connections
  landing_page_id uuid REFERENCES landing_page_projects(id),
  email_sequence_id uuid REFERENCES email_sequences(id),
  
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE lead_magnet_projects ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view own lead magnets"
  ON lead_magnet_projects FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own lead magnets"
  ON lead_magnet_projects FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own lead magnets"
  ON lead_magnet_projects FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own lead magnets"
  ON lead_magnet_projects FOR DELETE
  USING (auth.uid() = user_id);

CREATE POLICY "Service role can insert lead magnets"
  ON lead_magnet_projects FOR INSERT
  WITH CHECK (true);

-- Create form_submissions table
CREATE TABLE form_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Source Tracking
  landing_page_id uuid REFERENCES landing_page_projects(id) NOT NULL,
  lead_magnet_id uuid REFERENCES lead_magnet_projects(id),
  
  -- Lead Data
  email text NOT NULL,
  first_name text,
  last_name text,
  phone text,
  company text,
  additional_data jsonb,
  
  -- Marketing Consent
  opted_in_marketing boolean DEFAULT true,
  
  -- Tracking
  utm_source text,
  utm_medium text,
  utm_campaign text,
  referrer text,
  user_agent text,
  ip_address text,
  
  -- Lead Magnet Delivery
  lead_magnet_sent boolean DEFAULT false,
  lead_magnet_sent_at timestamptz,
  
  -- Email Sequence
  added_to_sequence boolean DEFAULT false,
  sequence_id uuid REFERENCES email_sequences(id),
  
  created_at timestamptz DEFAULT now()
);

-- Indexes for performance
CREATE INDEX idx_form_submissions_landing_page ON form_submissions(landing_page_id);
CREATE INDEX idx_form_submissions_email ON form_submissions(email);
CREATE INDEX idx_form_submissions_created ON form_submissions(created_at DESC);
CREATE INDEX idx_form_submissions_lead_magnet ON form_submissions(lead_magnet_id);

-- Enable RLS
ALTER TABLE form_submissions ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view submissions for their landing pages"
  ON form_submissions FOR SELECT
  USING (
    landing_page_id IN (
      SELECT id FROM landing_page_projects WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Anyone can insert form submissions"
  ON form_submissions FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Service role can manage form submissions"
  ON form_submissions FOR ALL
  USING (true);

-- Update landing_page_projects table
ALTER TABLE landing_page_projects
ADD COLUMN IF NOT EXISTS lead_magnet_id uuid REFERENCES lead_magnet_projects(id),
ADD COLUMN IF NOT EXISTS form_config jsonb DEFAULT '{"fields": ["email", "first_name"], "submitText": "Download Now", "redirectUrl": null}'::jsonb,
ADD COLUMN IF NOT EXISTS email_sequence_id uuid REFERENCES email_sequences(id);

-- Create trigger for updated_at
CREATE OR REPLACE FUNCTION update_lead_magnet_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER lead_magnet_updated_at
  BEFORE UPDATE ON lead_magnet_projects
  FOR EACH ROW
  EXECUTE FUNCTION update_lead_magnet_updated_at();