-- Create hire_postings table to store generated hiring packages
CREATE TABLE hire_postings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  
  -- Input data
  initial_description TEXT NOT NULL,
  hours_per_week TEXT NOT NULL,
  experience_level TEXT NOT NULL,
  budget_range TEXT NOT NULL,
  hiring_goal TEXT NOT NULL,
  
  -- Generated content (JSONB with all 8 sections)
  generated_content JSONB NOT NULL,
  
  -- Metadata
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Enable RLS
ALTER TABLE hire_postings ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view their own hire postings"
  ON hire_postings
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own hire postings"
  ON hire_postings
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own hire postings"
  ON hire_postings
  FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own hire postings"
  ON hire_postings
  FOR DELETE
  USING (auth.uid() = user_id);

-- Add trigger for updated_at
CREATE TRIGGER update_hire_postings_updated_at
  BEFORE UPDATE ON hire_postings
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();