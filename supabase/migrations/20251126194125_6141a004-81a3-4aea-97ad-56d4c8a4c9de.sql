-- Add sequence_emails table to migration history
-- This table exists but was created manually outside migrations

DO $$ 
BEGIN
  -- Check if sequence_emails table exists, if not create it
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables 
    WHERE table_schema = 'public' AND table_name = 'sequence_emails'
  ) THEN
    CREATE TABLE public.sequence_emails (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      sequence_id UUID NOT NULL REFERENCES public.email_sequences(id) ON DELETE CASCADE,
      email_project_id UUID REFERENCES public.email_projects(id) ON DELETE SET NULL,
      step_order INTEGER NOT NULL,
      delay_days INTEGER NOT NULL DEFAULT 0,
      delay_hours INTEGER NOT NULL DEFAULT 0,
      subject_line TEXT,
      email_content TEXT,
      trigger_condition TEXT,
      notes TEXT,
      created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
      updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
    );

    -- Create indexes
    CREATE INDEX idx_sequence_emails_sequence_id ON public.sequence_emails(sequence_id);
    CREATE INDEX idx_sequence_emails_email_project_id ON public.sequence_emails(email_project_id);
    CREATE INDEX idx_sequence_emails_step_order ON public.sequence_emails(step_order);

    -- Enable RLS
    ALTER TABLE public.sequence_emails ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

-- Note: RLS policies already exist for this table
-- This migration documents the schema for version control purposes