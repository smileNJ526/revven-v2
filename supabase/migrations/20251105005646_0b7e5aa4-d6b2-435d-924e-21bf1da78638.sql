-- Add detailed scoring fields to competitor_email_analysis
ALTER TABLE public.competitor_email_analysis
ADD COLUMN IF NOT EXISTS subject_line_score INTEGER CHECK (subject_line_score >= 0 AND subject_line_score <= 100),
ADD COLUMN IF NOT EXISTS copy_quality_score INTEGER CHECK (copy_quality_score >= 0 AND copy_quality_score <= 100),
ADD COLUMN IF NOT EXISTS cta_score INTEGER CHECK (cta_score >= 0 AND cta_score <= 100),
ADD COLUMN IF NOT EXISTS effectiveness_score INTEGER CHECK (effectiveness_score >= 0 AND effectiveness_score <= 100),
ADD COLUMN IF NOT EXISTS subject_line_feedback TEXT,
ADD COLUMN IF NOT EXISTS copy_quality_feedback TEXT,
ADD COLUMN IF NOT EXISTS cta_feedback TEXT;