-- Create landing page analysis table
CREATE TABLE IF NOT EXISTS public.landing_page_analysis (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email_id UUID NOT NULL REFERENCES public.competitor_emails(id) ON DELETE CASCADE,
  cta_url TEXT NOT NULL,
  page_title TEXT,
  headline TEXT,
  subheadline TEXT,
  offer_details JSONB DEFAULT '{}',
  page_structure JSONB DEFAULT '{}',
  cta_buttons JSONB DEFAULT '[]',
  messaging_consistency_score INTEGER,
  scraped_content TEXT,
  images_found JSONB DEFAULT '[]',
  analyzed_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.landing_page_analysis ENABLE ROW LEVEL SECURITY;

-- Users can view landing page analysis from their competitor emails
CREATE POLICY "Users can view landing page analysis from their competitors"
  ON public.landing_page_analysis
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.competitor_emails ce
      JOIN public.competitors c ON c.id = ce.competitor_id
      WHERE ce.id = landing_page_analysis.email_id
      AND c.user_id = auth.uid()
    )
  );

-- Service role can insert/update landing page analysis
CREATE POLICY "Service role can insert landing page analysis"
  ON public.landing_page_analysis
  FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Service role can update landing page analysis"
  ON public.landing_page_analysis
  FOR UPDATE
  USING (true);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_landing_page_analysis_email_id 
  ON public.landing_page_analysis(email_id);

CREATE INDEX IF NOT EXISTS idx_landing_page_analysis_cta_url 
  ON public.landing_page_analysis(cta_url);