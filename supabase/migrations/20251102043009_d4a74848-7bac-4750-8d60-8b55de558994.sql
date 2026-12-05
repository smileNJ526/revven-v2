-- Create my_emails table for user's own emails
CREATE TABLE my_emails (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subject_line TEXT NOT NULL,
  preview_text TEXT,
  send_datetime TIMESTAMP WITH TIME ZONE NOT NULL,
  html_body TEXT,
  plain_text_body TEXT,
  raw_file_url TEXT,
  email_platform TEXT,
  external_email_id TEXT,
  word_count INTEGER,
  reading_level DECIMAL(3,1),
  is_analyzed BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_my_emails_user ON my_emails(user_id);
CREATE INDEX idx_my_emails_send_date ON my_emails(send_datetime DESC);
CREATE INDEX idx_my_emails_analyzed ON my_emails(is_analyzed);

-- Create my_email_analysis table
CREATE TABLE my_email_analysis (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  my_email_id UUID NOT NULL REFERENCES my_emails(id) ON DELETE CASCADE UNIQUE,
  copy_framework TEXT,
  emotional_triggers JSONB,
  hook_type TEXT,
  cta_primary TEXT,
  cta_count INTEGER,
  proof_elements JSONB,
  voice_characteristics JSONB,
  offer_detected BOOLEAN DEFAULT false,
  offer_details JSONB,
  images_urls JSONB,
  links_extracted JSONB,
  key_insights JSONB,
  overall_score INTEGER,
  analyzed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_my_email_analysis_email ON my_email_analysis(my_email_id);

-- Create email_comparisons table
CREATE TABLE email_comparisons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  my_email_id UUID NOT NULL REFERENCES my_emails(id) ON DELETE CASCADE UNIQUE,
  compared_competitor_ids JSONB NOT NULL,
  competitor_benchmark JSONB NOT NULL,
  scores JSONB NOT NULL,
  gaps_identified JSONB NOT NULL,
  strengths_identified JSONB NOT NULL,
  specific_recommendations JSONB NOT NULL,
  competitor_example_ids JSONB,
  compared_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_email_comparisons_my_email ON email_comparisons(my_email_id);

-- Create user_comparison_settings table
CREATE TABLE user_comparison_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  comparison_enabled BOOLEAN DEFAULT false,
  selected_competitor_ids JSONB,
  my_email_ingest_method TEXT,
  my_email_address TEXT,
  api_connection_data JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_user_comparison_settings_user ON user_comparison_settings(user_id);
CREATE UNIQUE INDEX idx_user_comparison_settings_email ON user_comparison_settings(my_email_address) WHERE my_email_address IS NOT NULL;

-- Create user_goals table
CREATE TABLE user_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  metric_name TEXT NOT NULL,
  current_score INTEGER NOT NULL,
  target_score INTEGER NOT NULL,
  target_date DATE,
  status TEXT DEFAULT 'active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_user_goals_user ON user_goals(user_id);
CREATE INDEX idx_user_goals_status ON user_goals(status);

-- Create recommendations_given table
CREATE TABLE recommendations_given (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  my_email_id UUID NOT NULL REFERENCES my_emails(id) ON DELETE CASCADE,
  recommendation_text TEXT NOT NULL,
  how_to_fix TEXT NOT NULL,
  priority TEXT NOT NULL,
  category TEXT NOT NULL,
  competitor_example_email_id UUID REFERENCES competitor_emails(id),
  expected_impact TEXT,
  status TEXT DEFAULT 'pending',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_recommendations_my_email ON recommendations_given(my_email_id);
CREATE INDEX idx_recommendations_status ON recommendations_given(status);

-- Create improvement_tracking table
CREATE TABLE improvement_tracking (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  metric_name TEXT NOT NULL,
  score INTEGER NOT NULL,
  measurement_date DATE DEFAULT CURRENT_DATE,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_improvement_tracking_user ON improvement_tracking(user_id);
CREATE INDEX idx_improvement_tracking_date ON improvement_tracking(measurement_date DESC);
CREATE INDEX idx_improvement_tracking_metric ON improvement_tracking(metric_name);

-- RLS Policies for my_emails
ALTER TABLE my_emails ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own emails"
  ON my_emails FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own emails"
  ON my_emails FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own emails"
  ON my_emails FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own emails"
  ON my_emails FOR DELETE
  USING (auth.uid() = user_id);

-- RLS Policies for my_email_analysis
ALTER TABLE my_email_analysis ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view analysis of their own emails"
  ON my_email_analysis FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM my_emails
    WHERE my_emails.id = my_email_analysis.my_email_id
    AND my_emails.user_id = auth.uid()
  ));

CREATE POLICY "Service role can insert analysis"
  ON my_email_analysis FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Service role can update analysis"
  ON my_email_analysis FOR UPDATE
  USING (true);

-- RLS Policies for email_comparisons
ALTER TABLE email_comparisons ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view comparisons of their own emails"
  ON email_comparisons FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM my_emails
    WHERE my_emails.id = email_comparisons.my_email_id
    AND my_emails.user_id = auth.uid()
  ));

CREATE POLICY "Service role can insert comparisons"
  ON email_comparisons FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Service role can update comparisons"
  ON email_comparisons FOR UPDATE
  USING (true);

-- RLS Policies for user_comparison_settings
ALTER TABLE user_comparison_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own settings"
  ON user_comparison_settings FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own settings"
  ON user_comparison_settings FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own settings"
  ON user_comparison_settings FOR UPDATE
  USING (auth.uid() = user_id);

-- RLS Policies for user_goals
ALTER TABLE user_goals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own goals"
  ON user_goals FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own goals"
  ON user_goals FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own goals"
  ON user_goals FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own goals"
  ON user_goals FOR DELETE
  USING (auth.uid() = user_id);

-- RLS Policies for recommendations_given
ALTER TABLE recommendations_given ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view recommendations for their emails"
  ON recommendations_given FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM my_emails
    WHERE my_emails.id = recommendations_given.my_email_id
    AND my_emails.user_id = auth.uid()
  ));

CREATE POLICY "Service role can manage recommendations"
  ON recommendations_given FOR ALL
  USING (true);

-- RLS Policies for improvement_tracking
ALTER TABLE improvement_tracking ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own tracking"
  ON improvement_tracking FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Service role can insert tracking"
  ON improvement_tracking FOR INSERT
  WITH CHECK (true);