-- Add title column to prompts table
ALTER TABLE public.prompts
ADD COLUMN title text;

-- Add title column to top_prompts table
ALTER TABLE public.top_prompts
ADD COLUMN title text;

-- Add category column to prompts table for tagging
ALTER TABLE public.prompts
ADD COLUMN category text;