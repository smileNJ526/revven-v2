-- Add email_sequences table to migration history
-- This table exists but was created manually outside migrations

DO $$ 
BEGIN
  -- Check if email_sequences table exists, if not create it
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables 
    WHERE table_schema = 'public' AND table_name = 'email_sequences'
  ) THEN
    CREATE TABLE public.email_sequences (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
      workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      description TEXT,
      sequence_type TEXT NOT NULL,
      is_active BOOLEAN NOT NULL DEFAULT true,
      goal TEXT,
      created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
      updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
    );

    -- Create indexes
    CREATE INDEX idx_email_sequences_user_id ON public.email_sequences(user_id);
    CREATE INDEX idx_email_sequences_workspace_id ON public.email_sequences(workspace_id);
    CREATE INDEX idx_email_sequences_is_active ON public.email_sequences(is_active);

    -- Enable RLS
    ALTER TABLE public.email_sequences ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

-- Note: RLS policies already exist for this table
-- This migration documents the schema for version control purposes