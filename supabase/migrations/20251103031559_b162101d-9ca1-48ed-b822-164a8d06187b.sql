-- Create email_projects table
CREATE TABLE IF NOT EXISTS email_projects (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    
    -- Project basics
    project_name TEXT NOT NULL,
    email_type TEXT NOT NULL,
    business_name TEXT NOT NULL,
    product_service TEXT NOT NULL,
    target_audience TEXT NOT NULL,
    
    -- Goals
    primary_goal TEXT NOT NULL,
    secondary_goal TEXT,
    
    -- Framework
    framework TEXT NOT NULL DEFAULT 'AIDA',
    
    -- Message details
    main_benefit TEXT NOT NULL,
    pain_points TEXT NOT NULL,
    unique_value TEXT NOT NULL,
    proof_elements TEXT,
    call_to_action TEXT NOT NULL,
    urgency_element TEXT,
    
    -- Personalization
    recipient_name TEXT,
    company_name TEXT,
    recent_activity TEXT,
    personal_trigger TEXT,
    
    -- Style
    tone TEXT NOT NULL DEFAULT 'Professional',
    formality_level INTEGER DEFAULT 7 CHECK (formality_level >= 1 AND formality_level <= 10),
    emotional_intensity INTEGER DEFAULT 7 CHECK (emotional_intensity >= 1 AND emotional_intensity <= 10),
    
    -- Advanced settings
    subject_line_style TEXT NOT NULL DEFAULT 'Benefit',
    subject_line_variants INTEGER DEFAULT 5,
    email_length TEXT NOT NULL DEFAULT 'Medium (150-300 words)',
    include_ps BOOLEAN DEFAULT TRUE,
    include_testimonial BOOLEAN DEFAULT FALSE,
    
    -- Psychology
    triggers TEXT[] DEFAULT ARRAY[]::TEXT[],
    
    -- Variants
    generate_variants BOOLEAN DEFAULT TRUE,
    variant_count INTEGER DEFAULT 3,
    
    -- Brand voice
    brand_voice_id UUID REFERENCES brand_voices(id) ON DELETE SET NULL,
    
    -- Generated content
    generated_emails JSONB,
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index on user_id for faster queries
CREATE INDEX idx_email_projects_user_id ON email_projects(user_id);

-- Create index on created_at for sorting
CREATE INDEX idx_email_projects_created_at ON email_projects(created_at DESC);

-- Enable Row Level Security
ALTER TABLE email_projects ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view their own email projects"
    ON email_projects FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own email projects"
    ON email_projects FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own email projects"
    ON email_projects FOR UPDATE
    USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own email projects"
    ON email_projects FOR DELETE
    USING (auth.uid() = user_id);