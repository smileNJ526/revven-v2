-- Add rating columns to prompts table
ALTER TABLE prompts ADD COLUMN IF NOT EXISTS rating_sum INTEGER DEFAULT 0;
ALTER TABLE prompts ADD COLUMN IF NOT EXISTS rating_count INTEGER DEFAULT 0;
ALTER TABLE prompts ADD COLUMN IF NOT EXISTS average_rating DECIMAL(3,2) GENERATED ALWAYS AS 
  (CASE WHEN rating_count > 0 THEN ROUND(CAST(rating_sum AS DECIMAL) / rating_count, 2) ELSE 0 END) STORED;

-- Create prompt_ratings table
CREATE TABLE prompt_ratings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  prompt_id UUID REFERENCES prompts(id) ON DELETE CASCADE NOT NULL,
  user_id UUID NOT NULL,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(prompt_id, user_id)
);

-- Enable RLS
ALTER TABLE prompt_ratings ENABLE ROW LEVEL SECURITY;

-- Users can view all ratings
CREATE POLICY "Anyone can view ratings"
  ON prompt_ratings FOR SELECT
  USING (true);

-- Users can insert their own ratings
CREATE POLICY "Users can insert their own ratings"
  ON prompt_ratings FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Users can update their own ratings
CREATE POLICY "Users can update their own ratings"
  ON prompt_ratings FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Function to update prompt rating aggregates
CREATE OR REPLACE FUNCTION update_prompt_ratings()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE prompts
  SET 
    rating_sum = COALESCE((SELECT SUM(rating) FROM prompt_ratings WHERE prompt_id = COALESCE(NEW.prompt_id, OLD.prompt_id)), 0),
    rating_count = COALESCE((SELECT COUNT(*) FROM prompt_ratings WHERE prompt_id = COALESCE(NEW.prompt_id, OLD.prompt_id)), 0)
  WHERE id = COALESCE(NEW.prompt_id, OLD.prompt_id);
  
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Trigger on INSERT, UPDATE, DELETE
CREATE TRIGGER update_prompt_ratings_trigger
AFTER INSERT OR UPDATE OR DELETE ON prompt_ratings
FOR EACH ROW
EXECUTE FUNCTION update_prompt_ratings();