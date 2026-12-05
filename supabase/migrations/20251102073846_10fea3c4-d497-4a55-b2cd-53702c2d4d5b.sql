-- Drop the old restrictive policy
DROP POLICY IF EXISTS "Users can insert their own images" ON user_images;

-- Create new policy that allows Elite, Beast, and Admin users to save images
-- (matching the access control in the Creator page)
CREATE POLICY "Users can insert their own images" ON user_images
  FOR INSERT
  WITH CHECK (
    auth.uid() = user_id AND 
    (
      has_role(auth.uid(), 'admin'::app_role) OR
      has_role(auth.uid(), 'elite_member'::app_role) OR
      has_role(auth.uid(), 'beast'::app_role)
    )
  );