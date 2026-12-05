-- Add token and cost tracking columns to usage_logs
ALTER TABLE usage_logs 
ADD COLUMN IF NOT EXISTS model_used TEXT,
ADD COLUMN IF NOT EXISTS input_tokens INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS output_tokens INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS total_tokens INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS estimated_cost_usd DECIMAL(10,6) DEFAULT 0;

-- Add indexes for efficient cost queries
CREATE INDEX IF NOT EXISTS idx_usage_logs_cost ON usage_logs(estimated_cost_usd DESC);
CREATE INDEX IF NOT EXISTS idx_usage_logs_model ON usage_logs(model_used);
CREATE INDEX IF NOT EXISTS idx_usage_logs_created_at ON usage_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_usage_logs_user_created ON usage_logs(user_id, created_at DESC);