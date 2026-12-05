-- Create ebook_projects table
CREATE TABLE public.ebook_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  workspace_id UUID REFERENCES public.workspaces(id) ON DELETE SET NULL,
  
  -- Book metadata
  title TEXT NOT NULL,
  author_name TEXT NOT NULL,
  topic TEXT NOT NULL,
  target_audience TEXT NOT NULL,
  tone TEXT NOT NULL DEFAULT 'conversational',
  
  -- CTA configuration
  cta_enabled BOOLEAN DEFAULT false,
  cta_text TEXT,
  cta_url TEXT,
  
  -- Book structure
  table_of_contents JSONB DEFAULT '[]'::jsonb,
  chapters JSONB DEFAULT '[]'::jsonb,
  book_cover_url TEXT,
  
  -- Generation state
  status TEXT NOT NULL DEFAULT 'draft',
  current_step TEXT DEFAULT 'setup',
  current_chapter INTEGER DEFAULT 0,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.ebook_projects ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view their own ebooks"
  ON public.ebook_projects
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own ebooks"
  ON public.ebook_projects
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own ebooks"
  ON public.ebook_projects
  FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own ebooks"
  ON public.ebook_projects
  FOR DELETE
  USING (auth.uid() = user_id);

-- Create trigger for updated_at
CREATE TRIGGER update_ebook_projects_updated_at
  BEFORE UPDATE ON public.ebook_projects
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Add ebook generator tool to tools table
INSERT INTO public.tools (
  title,
  description,
  system_prompt,
  image_url,
  is_active
) VALUES (
  'Non-Fiction Ebook Generator',
  'Create complete, professional non-fiction ebooks in minutes with AI-powered writing that sounds authentically human. Generate titles, table of contents, full chapters, and book covers.',
  'You are an expert non-fiction book writer and editor. Your goal is to help create high-quality, engaging, human-sounding content that provides real value to readers.',
  '/placeholder.svg',
  true
);