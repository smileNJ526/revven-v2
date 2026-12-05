-- Add is_public column to ebook_projects for community sharing
ALTER TABLE public.ebook_projects 
ADD COLUMN IF NOT EXISTS is_public BOOLEAN DEFAULT false;

-- Add an index for faster public ebook queries
CREATE INDEX IF NOT EXISTS idx_ebook_projects_is_public ON public.ebook_projects(is_public) WHERE is_public = true;