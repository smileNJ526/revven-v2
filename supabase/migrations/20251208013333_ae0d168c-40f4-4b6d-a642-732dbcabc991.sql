-- Allow anyone to view public ebooks
CREATE POLICY "Anyone can view public ebooks" 
ON public.ebook_projects 
FOR SELECT 
USING (is_public = true);

-- Allow anyone to view public user images
CREATE POLICY "Anyone can view public images" 
ON public.user_images 
FOR SELECT 
USING (is_public = true);

-- Allow anyone to view public user videos
CREATE POLICY "Anyone can view public videos" 
ON public.user_videos 
FOR SELECT 
USING (is_public = true);

-- Allow anyone to view public VSL projects
CREATE POLICY "Anyone can view public VSLs" 
ON public.vsl_projects 
FOR SELECT 
USING (is_public = true);