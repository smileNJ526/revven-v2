-- Add sharing capability to prompts table
ALTER TABLE public.prompts
ADD COLUMN is_public boolean DEFAULT false NOT NULL,
ADD COLUMN share_slug text UNIQUE;

-- Create index for faster lookups by share_slug
CREATE INDEX idx_prompts_share_slug ON public.prompts(share_slug) WHERE share_slug IS NOT NULL;

-- Add RLS policy to allow public access to shared prompts
CREATE POLICY "Anyone can view public prompts"
ON public.prompts
FOR SELECT
USING (is_public = true);

-- Add policy to allow users to update their own prompts to make them public
CREATE POLICY "Users can update their own prompts"
ON public.prompts
FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);