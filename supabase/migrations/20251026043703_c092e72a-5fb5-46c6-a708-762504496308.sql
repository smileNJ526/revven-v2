-- Create landing_page_projects table
CREATE TABLE public.landing_page_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  
  -- Step 1: Business Info
  business_name TEXT NOT NULL,
  industry TEXT NOT NULL,
  landing_page_goal TEXT NOT NULL,
  target_audience TEXT NOT NULL,
  main_offer TEXT NOT NULL,
  website_url TEXT,
  logo_url TEXT,
  
  -- Step 2: Design
  template_id TEXT NOT NULL,
  brand_colors JSONB NOT NULL DEFAULT '{"primary": "#000000", "secondary": "#000000"}'::jsonb,
  font_style TEXT NOT NULL DEFAULT 'Modern Sans',
  layout_density TEXT NOT NULL DEFAULT 'Balanced',
  cta_button_style TEXT NOT NULL DEFAULT 'Rounded',
  
  -- AI Generated Copy
  generated_copy JSONB,
  
  -- Step 3: Form Config
  form_fields JSONB DEFAULT '[]'::jsonb,
  form_submit_text TEXT DEFAULT 'Submit',
  thank_you_message TEXT DEFAULT 'Thank you for your submission!',
  
  -- Export
  html_export TEXT,
  preview_url TEXT,
  
  -- Meta
  status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'completed')),
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Enable RLS
ALTER TABLE public.landing_page_projects ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view their own landing page projects"
  ON public.landing_page_projects
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own landing page projects"
  ON public.landing_page_projects
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own landing page projects"
  ON public.landing_page_projects
  FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own landing page projects"
  ON public.landing_page_projects
  FOR DELETE
  USING (auth.uid() = user_id);

-- Create storage buckets
INSERT INTO storage.buckets (id, name, public) 
VALUES ('landing-page-logos', 'landing-page-logos', false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public) 
VALUES ('landing-page-previews', 'landing-page-previews', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for landing-page-logos
CREATE POLICY "Users can upload their own logos"
  ON storage.objects
  FOR INSERT
  WITH CHECK (
    bucket_id = 'landing-page-logos' AND
    auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Users can view their own logos"
  ON storage.objects
  FOR SELECT
  USING (
    bucket_id = 'landing-page-logos' AND
    auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Users can delete their own logos"
  ON storage.objects
  FOR DELETE
  USING (
    bucket_id = 'landing-page-logos' AND
    auth.uid()::text = (storage.foldername(name))[1]
  );

-- Storage policies for landing-page-previews (public)
CREATE POLICY "Anyone can view preview pages"
  ON storage.objects
  FOR SELECT
  USING (bucket_id = 'landing-page-previews');

CREATE POLICY "Authenticated users can upload previews"
  ON storage.objects
  FOR INSERT
  WITH CHECK (
    bucket_id = 'landing-page-previews' AND
    auth.uid() IS NOT NULL
  );

CREATE POLICY "Users can delete their own previews"
  ON storage.objects
  FOR DELETE
  USING (
    bucket_id = 'landing-page-previews' AND
    auth.uid()::text = (storage.foldername(name))[1]
  );

-- Create trigger for updated_at
CREATE TRIGGER update_landing_page_projects_updated_at
  BEFORE UPDATE ON public.landing_page_projects
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();