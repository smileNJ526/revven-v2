-- Add download permission to ebook_projects
ALTER TABLE public.ebook_projects ADD COLUMN IF NOT EXISTS allow_download boolean NOT NULL DEFAULT true;

-- Add download permission to coloring_book_projects
ALTER TABLE public.coloring_book_projects ADD COLUMN IF NOT EXISTS allow_download boolean NOT NULL DEFAULT true;