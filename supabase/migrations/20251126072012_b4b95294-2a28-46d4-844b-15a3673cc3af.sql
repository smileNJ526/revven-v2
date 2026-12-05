-- Create a public bucket for published landing pages
INSERT INTO storage.buckets (id, name, public)
VALUES ('published-landing-pages', 'published-landing-pages', true)
ON CONFLICT (id) DO UPDATE SET public = true;