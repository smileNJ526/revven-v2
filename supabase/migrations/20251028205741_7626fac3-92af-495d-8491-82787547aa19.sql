-- Allow anyone to view prompts that have been shared via share_slug
CREATE POLICY "Anyone can view shared prompts"
ON public.prompts
FOR SELECT
USING (share_slug IS NOT NULL);