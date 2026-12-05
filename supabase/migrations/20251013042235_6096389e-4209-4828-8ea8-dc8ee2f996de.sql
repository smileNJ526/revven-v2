-- Add copy_count to prompts table to track how many times a prompt has been copied
ALTER TABLE public.prompts 
ADD COLUMN copy_count integer NOT NULL DEFAULT 0;

-- Create an index for better performance on leaderboard queries
CREATE INDEX idx_prompts_copy_count ON public.prompts(copy_count DESC);
CREATE INDEX idx_prompts_rating_count ON public.prompts(rating_count DESC);
CREATE INDEX idx_prompts_average_rating ON public.prompts(average_rating DESC);