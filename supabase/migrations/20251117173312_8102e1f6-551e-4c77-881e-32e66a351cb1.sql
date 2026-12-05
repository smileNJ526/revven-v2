
-- Add service role policy for coloring_book_projects
CREATE POLICY "Service role can insert coloring book projects"
ON public.coloring_book_projects
FOR INSERT
TO service_role
WITH CHECK (true);

CREATE POLICY "Service role can update coloring book projects"
ON public.coloring_book_projects
FOR UPDATE
TO service_role
USING (true);
