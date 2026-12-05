-- Add recommendations field to store improvement suggestions
ALTER TABLE public.competitor_email_analysis
ADD COLUMN IF NOT EXISTS recommendations jsonb DEFAULT '{}'::jsonb;