-- Create table for competitor funnel/upsell pages
CREATE TABLE competitor_funnel_pages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  competitor_id UUID NOT NULL REFERENCES competitors(id) ON DELETE CASCADE,
  page_url TEXT NOT NULL,
  page_type TEXT NOT NULL DEFAULT 'upsell', -- upsell, downsell, order_form, thank_you, etc
  sequence_order INTEGER NOT NULL DEFAULT 1,
  page_title TEXT,
  headline TEXT,
  subheadline TEXT,
  offer_details JSONB DEFAULT '{}'::jsonb,
  price_points JSONB DEFAULT '[]'::jsonb,
  cta_buttons JSONB DEFAULT '[]'::jsonb,
  page_structure JSONB DEFAULT '{}'::jsonb,
  conversion_tactics JSONB DEFAULT '[]'::jsonb,
  images_found JSONB DEFAULT '[]'::jsonb,
  scraped_content TEXT,
  html_content TEXT,
  analyzed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Add RLS policies
ALTER TABLE competitor_funnel_pages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view funnel pages from their competitors"
  ON competitor_funnel_pages FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM competitors
      WHERE competitors.id = competitor_funnel_pages.competitor_id
      AND competitors.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert funnel pages for their competitors"
  ON competitor_funnel_pages FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM competitors
      WHERE competitors.id = competitor_funnel_pages.competitor_id
      AND competitors.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update funnel pages for their competitors"
  ON competitor_funnel_pages FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM competitors
      WHERE competitors.id = competitor_funnel_pages.competitor_id
      AND competitors.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete funnel pages for their competitors"
  ON competitor_funnel_pages FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM competitors
      WHERE competitors.id = competitor_funnel_pages.competitor_id
      AND competitors.user_id = auth.uid()
    )
  );

CREATE POLICY "Service role can manage funnel pages"
  ON competitor_funnel_pages FOR ALL
  USING (true)
  WITH CHECK (true);

-- Add index for faster lookups
CREATE INDEX idx_competitor_funnel_pages_competitor_id ON competitor_funnel_pages(competitor_id);
CREATE INDEX idx_competitor_funnel_pages_sequence ON competitor_funnel_pages(competitor_id, sequence_order);

-- Add trigger for updated_at
CREATE TRIGGER update_competitor_funnel_pages_updated_at
  BEFORE UPDATE ON competitor_funnel_pages
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();