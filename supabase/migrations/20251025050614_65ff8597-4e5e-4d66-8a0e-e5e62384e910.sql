-- Create user_integrations table for storing user-specific integration credentials
CREATE TABLE user_integrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users NOT NULL,
  
  -- Integration Type
  integration_type TEXT NOT NULL,
  
  -- GHL-specific fields
  ghl_webhook_url TEXT,
  ghl_location_id TEXT,
  
  -- Settings
  is_active BOOLEAN DEFAULT true,
  auto_sync_enabled BOOLEAN DEFAULT false,
  
  -- Metadata
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  
  -- Ensure one integration per type per user
  UNIQUE(user_id, integration_type)
);

-- Enable RLS
ALTER TABLE user_integrations ENABLE ROW LEVEL SECURITY;

-- RLS Policies for user_integrations
CREATE POLICY "Users can view only their own integrations"
  ON user_integrations FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own integrations"
  ON user_integrations FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own integrations"
  ON user_integrations FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own integrations"
  ON user_integrations FOR DELETE
  USING (auth.uid() = user_id);

-- Create ghl_sync_logs table for tracking sync history
CREATE TABLE ghl_sync_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users NOT NULL,
  calendar_id UUID REFERENCES content_calendars,
  
  -- Sync details
  days_synced INTEGER NOT NULL,
  status TEXT NOT NULL,
  error_message TEXT,
  
  -- Metadata
  synced_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE ghl_sync_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies for ghl_sync_logs
CREATE POLICY "Users can view their own sync logs"
  ON ghl_sync_logs FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Service role can insert sync logs"
  ON ghl_sync_logs FOR INSERT
  WITH CHECK (true);

-- Create trigger to update updated_at for user_integrations
CREATE TRIGGER update_user_integrations_updated_at
  BEFORE UPDATE ON user_integrations
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();