-- Phase 2: Voice Profiles & Offer Tracking Tables

-- Create offers table
CREATE TABLE offers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  competitor_id UUID REFERENCES competitors(id) ON DELETE CASCADE NOT NULL,
  offer_name TEXT,
  price DECIMAL(10,2),
  offer_type TEXT,
  payment_options JSONB DEFAULT '[]'::jsonb,
  bonuses JSONB DEFAULT '[]'::jsonb,
  guarantee TEXT,
  urgency_type TEXT,
  urgency_deadline TIMESTAMP WITH TIME ZONE,
  first_seen_date TIMESTAMP WITH TIME ZONE NOT NULL,
  last_seen_date TIMESTAMP WITH TIME ZONE NOT NULL,
  times_promoted INTEGER DEFAULT 1,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_offers_competitor ON offers(competitor_id);
CREATE INDEX idx_offers_active ON offers(is_active);

-- Enable RLS
ALTER TABLE offers ENABLE ROW LEVEL SECURITY;

-- RLS Policies for offers
CREATE POLICY "Users can view offers from their competitors"
  ON offers FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM competitors
      WHERE competitors.id = offers.competitor_id
      AND competitors.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can create offers for their competitors"
  ON offers FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM competitors
      WHERE competitors.id = offers.competitor_id
      AND competitors.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update offers for their competitors"
  ON offers FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM competitors
      WHERE competitors.id = offers.competitor_id
      AND competitors.user_id = auth.uid()
    )
  );

-- Create offer_emails junction table
CREATE TABLE offer_emails (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_id UUID REFERENCES offers(id) ON DELETE CASCADE NOT NULL,
  email_id UUID REFERENCES competitor_emails(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(offer_id, email_id)
);

CREATE INDEX idx_offer_emails_offer ON offer_emails(offer_id);
CREATE INDEX idx_offer_emails_email ON offer_emails(email_id);

-- Enable RLS
ALTER TABLE offer_emails ENABLE ROW LEVEL SECURITY;

-- RLS Policies for offer_emails
CREATE POLICY "Users can view offer_emails from their competitors"
  ON offer_emails FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM offers o
      JOIN competitors c ON c.id = o.competitor_id
      WHERE o.id = offer_emails.offer_id
      AND c.user_id = auth.uid()
    )
  );

CREATE POLICY "Service role can insert offer_emails"
  ON offer_emails FOR INSERT
  WITH CHECK (true);

-- Create frameworks table
CREATE TABLE frameworks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  framework_name TEXT UNIQUE NOT NULL,
  description TEXT,
  category TEXT,
  times_used INTEGER DEFAULT 0,
  example_email_ids JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE frameworks ENABLE ROW LEVEL SECURITY;

-- RLS Policies for frameworks
CREATE POLICY "Anyone can view frameworks"
  ON frameworks FOR SELECT
  USING (true);

-- Add new columns to competitors table
ALTER TABLE competitors 
ADD COLUMN voice_prompt TEXT,
ADD COLUMN voice_confidence_score INTEGER DEFAULT 0,
ADD COLUMN voice_last_updated TIMESTAMP WITH TIME ZONE,
ADD COLUMN avg_emails_per_week DECIMAL(5,2) DEFAULT 0,
ADD COLUMN most_common_send_day TEXT,
ADD COLUMN most_common_send_time TIME;