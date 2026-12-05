-- Add HTML content storage for swipe files
ALTER TABLE competitor_optin_page_analysis 
ADD COLUMN html_content TEXT;

ALTER TABLE landing_page_analysis 
ADD COLUMN html_content TEXT;

COMMENT ON COLUMN competitor_optin_page_analysis.html_content IS 'Full HTML content for swipe file reference';
COMMENT ON COLUMN landing_page_analysis.html_content IS 'Full HTML content for swipe file reference';