-- Add hosting and publishing columns to landing_page_projects
ALTER TABLE landing_page_projects 
ADD COLUMN IF NOT EXISTS slug TEXT,
ADD COLUMN IF NOT EXISTS is_published BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS published_html TEXT,
ADD COLUMN IF NOT EXISTS storage_path TEXT,
ADD COLUMN IF NOT EXISTS public_url TEXT,
ADD COLUMN IF NOT EXISTS custom_domain TEXT,
ADD COLUMN IF NOT EXISTS domain_verified BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS domain_verification_token TEXT,
ADD COLUMN IF NOT EXISTS ssl_status TEXT DEFAULT 'pending',
ADD COLUMN IF NOT EXISTS page_views INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS last_viewed_at TIMESTAMPTZ;

-- Create unique index on slug (only for non-null values)
CREATE UNIQUE INDEX IF NOT EXISTS landing_page_projects_slug_idx 
ON landing_page_projects(slug) 
WHERE slug IS NOT NULL;

-- Create index on custom_domain
CREATE INDEX IF NOT EXISTS landing_page_projects_custom_domain_idx 
ON landing_page_projects(custom_domain) 
WHERE custom_domain IS NOT NULL;

-- Create landing_page_domains table for custom domain management
CREATE TABLE IF NOT EXISTS landing_page_domains (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  landing_page_id UUID REFERENCES landing_page_projects(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id),
  domain TEXT UNIQUE NOT NULL,
  verification_token TEXT NOT NULL,
  is_verified BOOLEAN DEFAULT false,
  verified_at TIMESTAMPTZ,
  dns_records JSONB,
  ssl_provisioned BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS on landing_page_domains
ALTER TABLE landing_page_domains ENABLE ROW LEVEL SECURITY;

-- RLS policies for landing_page_domains
CREATE POLICY "Users can view their own domains"
ON landing_page_domains FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own domains"
ON landing_page_domains FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own domains"
ON landing_page_domains FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own domains"
ON landing_page_domains FOR DELETE
USING (auth.uid() = user_id);

-- Function to generate unique slug from business name
CREATE OR REPLACE FUNCTION generate_landing_page_slug(business_name TEXT, project_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  base_slug TEXT;
  final_slug TEXT;
  counter INTEGER := 0;
BEGIN
  -- Create base slug from business name
  base_slug := lower(regexp_replace(business_name, '[^a-zA-Z0-9]+', '-', 'g'));
  base_slug := trim(both '-' from base_slug);
  
  -- Try to find unique slug
  final_slug := base_slug;
  
  LOOP
    -- Check if slug exists (excluding current project)
    IF NOT EXISTS (
      SELECT 1 FROM landing_page_projects 
      WHERE slug = final_slug AND id != project_id
    ) THEN
      RETURN final_slug;
    END IF;
    
    -- Increment counter and try again
    counter := counter + 1;
    final_slug := base_slug || '-' || counter;
  END LOOP;
END;
$$;

-- Add updated_at trigger for landing_page_domains
CREATE TRIGGER update_landing_page_domains_updated_at
BEFORE UPDATE ON landing_page_domains
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();