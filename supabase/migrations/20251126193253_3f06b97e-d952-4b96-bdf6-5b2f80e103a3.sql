-- Add campaigns and campaign_emails tables to migration history
-- These tables exist but were created manually outside migrations

DO $$ 
BEGIN
  -- Check if campaigns table exists, if not create it
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables 
    WHERE table_schema = 'public' AND table_name = 'campaigns'
  ) THEN
    CREATE TABLE public.campaigns (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
      workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE,
      kb_id UUID REFERENCES public.knowledge_bases(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      campaign_type TEXT NOT NULL DEFAULT 'single',
      target_product TEXT,
      target_audience TEXT,
      key_differentiation TEXT,
      main_objection TEXT,
      status TEXT NOT NULL DEFAULT 'draft',
      created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
      updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
      settings JSONB DEFAULT '{}'::jsonb,
      voice_tone TEXT,
      voice_examples JSONB DEFAULT '[]'::jsonb,
      specific_objections JSONB DEFAULT '[]'::jsonb,
      differentiation JSONB DEFAULT '{}'::jsonb,
      transformation_timeline JSONB DEFAULT '{}'::jsonb,
      funnel_context JSONB DEFAULT '{}'::jsonb,
      email_type TEXT,
      business_name TEXT,
      business_website TEXT,
      business_description TEXT,
      audience_description TEXT,
      email_goal TEXT,
      copywriting_framework TEXT,
      main_message TEXT,
      call_to_action TEXT,
      personalization_level TEXT DEFAULT 'medium',
      formality_level TEXT DEFAULT 'balanced',
      emotional_intensity TEXT DEFAULT 'medium',
      psychological_triggers JSONB DEFAULT '[]'::jsonb,
      ab_testing_options JSONB,
      is_draft BOOLEAN DEFAULT false
    );

    -- Create indexes
    CREATE INDEX idx_campaigns_user_id ON public.campaigns(user_id);
    CREATE INDEX idx_campaigns_workspace_id ON public.campaigns(workspace_id);
    CREATE INDEX idx_campaigns_kb_id ON public.campaigns(kb_id);
    CREATE INDEX idx_campaigns_status ON public.campaigns(status);

    -- Enable RLS
    ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
  END IF;

  -- Check if campaign_emails table exists, if not create it
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables 
    WHERE table_schema = 'public' AND table_name = 'campaign_emails'
  ) THEN
    CREATE TABLE public.campaign_emails (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
      sequence_order INTEGER NOT NULL DEFAULT 1,
      subject_line TEXT,
      preview_text TEXT,
      body_html TEXT,
      body_plain TEXT,
      readability_score INTEGER,
      engagement_score INTEGER,
      conversion_score INTEGER,
      created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
      updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
      variant_label TEXT,
      is_primary_variant BOOLEAN DEFAULT true
    );

    -- Create indexes
    CREATE INDEX idx_campaign_emails_campaign_id ON public.campaign_emails(campaign_id);

    -- Enable RLS
    ALTER TABLE public.campaign_emails ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

-- Note: RLS policies already exist for these tables
-- This migration documents the schema for version control purposes