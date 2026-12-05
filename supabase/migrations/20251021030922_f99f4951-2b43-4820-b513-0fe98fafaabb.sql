-- Create VSL projects table
CREATE TABLE public.vsl_projects (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  project_name TEXT NOT NULL,
  product_name TEXT NOT NULL,
  target_audience TEXT,
  problem_solution TEXT,
  unique_mechanism TEXT,
  proof_elements TEXT,
  price_point TEXT,
  guarantee TEXT,
  urgency_scarcity TEXT,
  tone TEXT DEFAULT 'conversational',
  generated_script TEXT,
  share_slug TEXT UNIQUE,
  is_public BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.vsl_projects ENABLE ROW LEVEL SECURITY;

-- Users can view their own projects
CREATE POLICY "Users can view their own VSL projects"
ON public.vsl_projects
FOR SELECT
USING (auth.uid() = user_id);

-- Users can create their own projects
CREATE POLICY "Users can create their own VSL projects"
ON public.vsl_projects
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Users can update their own projects
CREATE POLICY "Users can update their own VSL projects"
ON public.vsl_projects
FOR UPDATE
USING (auth.uid() = user_id);

-- Users can delete their own projects
CREATE POLICY "Users can delete their own VSL projects"
ON public.vsl_projects
FOR DELETE
USING (auth.uid() = user_id);

-- Anyone can view public VSL projects
CREATE POLICY "Anyone can view public VSL projects"
ON public.vsl_projects
FOR SELECT
USING (is_public = true);

-- Create trigger for updated_at
CREATE TRIGGER update_vsl_projects_updated_at
BEFORE UPDATE ON public.vsl_projects
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();