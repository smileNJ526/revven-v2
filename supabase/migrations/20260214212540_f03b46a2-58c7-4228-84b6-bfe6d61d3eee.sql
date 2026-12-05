
-- Add share_slug to ebook_projects
ALTER TABLE public.ebook_projects ADD COLUMN IF NOT EXISTS share_slug text UNIQUE;

-- Add share_slug to coloring_book_projects  
ALTER TABLE public.coloring_book_projects ADD COLUMN IF NOT EXISTS share_slug text UNIQUE;

-- Allow public read access for shared ebooks/coloring books via share_slug
CREATE POLICY "Anyone can view shared ebooks by slug"
ON public.ebook_projects
FOR SELECT
USING (share_slug IS NOT NULL);

CREATE POLICY "Anyone can view shared coloring books by slug"
ON public.coloring_book_projects
FOR SELECT
USING (share_slug IS NOT NULL);
