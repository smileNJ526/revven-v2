-- Add external_email_id column to competitor_emails for deduplication
ALTER TABLE public.competitor_emails
ADD COLUMN IF NOT EXISTS external_email_id TEXT;

-- Create unique index to prevent duplicates at database level
CREATE UNIQUE INDEX IF NOT EXISTS competitor_emails_external_id_unique 
ON public.competitor_emails(competitor_id, external_email_id) 
WHERE external_email_id IS NOT NULL;