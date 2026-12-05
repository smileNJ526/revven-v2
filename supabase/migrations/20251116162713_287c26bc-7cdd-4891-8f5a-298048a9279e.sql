-- Add version column to brand_voices table to track full vs lite questionnaire
ALTER TABLE public.brand_voices 
ADD COLUMN version text NOT NULL DEFAULT 'full' CHECK (version IN ('full', 'lite'));