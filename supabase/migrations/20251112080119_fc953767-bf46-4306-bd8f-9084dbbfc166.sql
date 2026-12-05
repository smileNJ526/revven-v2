-- Create coloring_book_projects table
CREATE TABLE public.coloring_book_projects (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  title TEXT NOT NULL,
  author_name TEXT NOT NULL,
  theme TEXT NOT NULL,
  num_pages INTEGER NOT NULL DEFAULT 25,
  book_cover_url TEXT,
  pages JSONB,
  status TEXT NOT NULL DEFAULT 'draft',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.coloring_book_projects ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view their own coloring book projects" 
ON public.coloring_book_projects 
FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own coloring book projects" 
ON public.coloring_book_projects 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own coloring book projects" 
ON public.coloring_book_projects 
FOR UPDATE 
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own coloring book projects" 
ON public.coloring_book_projects 
FOR DELETE 
USING (auth.uid() = user_id);

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_coloring_book_projects_updated_at
BEFORE UPDATE ON public.coloring_book_projects
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();