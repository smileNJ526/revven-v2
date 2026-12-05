-- Create competitors table
CREATE TABLE public.competitors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  industry TEXT,
  website TEXT,
  monitoring_email TEXT UNIQUE NOT NULL,
  total_emails INTEGER DEFAULT 0,
  first_email_date TIMESTAMP WITH TIME ZONE,
  last_email_date TIMESTAMP WITH TIME ZONE,
  notes TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create emails table
CREATE TABLE public.competitor_emails (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  competitor_id UUID NOT NULL REFERENCES public.competitors(id) ON DELETE CASCADE,
  subject_line TEXT NOT NULL,
  preview_text TEXT,
  from_name TEXT,
  from_email TEXT,
  send_datetime TIMESTAMP WITH TIME ZONE NOT NULL,
  day_of_week TEXT,
  time_of_day TIME,
  html_body TEXT,
  plain_text_body TEXT,
  raw_file_url TEXT,
  word_count INTEGER,
  reading_level DECIMAL(3,1),
  is_analyzed BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create email_analysis table
CREATE TABLE public.competitor_email_analysis (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email_id UUID NOT NULL REFERENCES public.competitor_emails(id) ON DELETE CASCADE UNIQUE,
  copy_framework TEXT,
  emotional_triggers JSONB,
  hook_type TEXT,
  cta_primary TEXT,
  cta_count INTEGER,
  proof_elements JSONB,
  voice_characteristics JSONB,
  offer_detected BOOLEAN DEFAULT false,
  offer_price DECIMAL(10,2),
  offer_type TEXT,
  urgency_level TEXT,
  images_urls JSONB,
  links_extracted JSONB,
  key_insights JSONB,
  overall_score INTEGER,
  analyzed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes
CREATE INDEX idx_competitor_emails_competitor ON public.competitor_emails(competitor_id);
CREATE INDEX idx_competitor_emails_send_date ON public.competitor_emails(send_datetime DESC);
CREATE INDEX idx_competitor_email_analysis_email ON public.competitor_email_analysis(email_id);
CREATE INDEX idx_competitors_user ON public.competitors(user_id);

-- Enable RLS
ALTER TABLE public.competitors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitor_emails ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitor_email_analysis ENABLE ROW LEVEL SECURITY;

-- RLS Policies for competitors
CREATE POLICY "Users can view their own competitors"
  ON public.competitors FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own competitors"
  ON public.competitors FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own competitors"
  ON public.competitors FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own competitors"
  ON public.competitors FOR DELETE
  USING (auth.uid() = user_id);

-- RLS Policies for emails
CREATE POLICY "Users can view emails from their competitors"
  ON public.competitor_emails FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.competitors
    WHERE competitors.id = competitor_emails.competitor_id
    AND competitors.user_id = auth.uid()
  ));

CREATE POLICY "Service role can insert emails"
  ON public.competitor_emails FOR INSERT
  WITH CHECK (true);

-- RLS Policies for email analysis
CREATE POLICY "Users can view analysis from their competitors"
  ON public.competitor_email_analysis FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.competitor_emails
    JOIN public.competitors ON competitors.id = competitor_emails.competitor_id
    WHERE competitor_emails.id = competitor_email_analysis.email_id
    AND competitors.user_id = auth.uid()
  ));

CREATE POLICY "Service role can insert analysis"
  ON public.competitor_email_analysis FOR INSERT
  WITH CHECK (true);

-- Trigger to update updated_at
CREATE TRIGGER update_competitors_updated_at
  BEFORE UPDATE ON public.competitors
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();