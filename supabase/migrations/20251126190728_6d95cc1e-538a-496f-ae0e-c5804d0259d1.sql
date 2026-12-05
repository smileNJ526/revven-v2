
-- Add kb_id column to email_projects table if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
      AND table_name = 'email_projects' 
      AND column_name = 'kb_id'
  ) THEN
    ALTER TABLE public.email_projects 
    ADD COLUMN kb_id UUID REFERENCES public.knowledge_bases(id) ON DELETE SET NULL;
    
    -- Create index for faster lookups
    CREATE INDEX idx_email_projects_kb_id ON public.email_projects(kb_id);
  END IF;
END $$;
