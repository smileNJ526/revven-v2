-- Add public read policy for shared VSL projects
CREATE POLICY "Anyone can view public shared VSL projects"
ON vsl_projects
FOR SELECT
USING (is_public = true);