-- Create table for opt-in page analysis
CREATE TABLE IF NOT EXISTS public.competitor_optin_page_analysis (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  competitor_id UUID NOT NULL REFERENCES public.competitors(id) ON DELETE CASCADE,
  page_url TEXT NOT NULL,
  page_title TEXT,
  headline TEXT,
  subheadline TEXT,
  value_proposition TEXT,
  form_fields JSONB DEFAULT '[]'::jsonb,
  cta_buttons JSONB DEFAULT '[]'::jsonb,
  trust_elements JSONB DEFAULT '[]'::jsonb,
  social_proof JSONB DEFAULT '[]'::jsonb,
  page_structure JSONB DEFAULT '{}'::jsonb,
  images_found JSONB DEFAULT '[]'::jsonb,
  scraped_content TEXT,
  analyzed_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(competitor_id)
);

-- Enable RLS
ALTER TABLE public.competitor_optin_page_analysis ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Users can view optin page analysis from their competitors"
  ON public.competitor_optin_page_analysis
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.competitors c
      WHERE c.id = competitor_optin_page_analysis.competitor_id
      AND c.user_id = auth.uid()
    )
  );

CREATE POLICY "Service role can insert optin page analysis"
  ON public.competitor_optin_page_analysis
  FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Service role can update optin page analysis"
  ON public.competitor_optin_page_analysis
  FOR UPDATE
  USING (true);

-- Index for faster lookups
CREATE INDEX idx_competitor_optin_page_analysis_competitor_id 
  ON public.competitor_optin_page_analysis(competitor_id);