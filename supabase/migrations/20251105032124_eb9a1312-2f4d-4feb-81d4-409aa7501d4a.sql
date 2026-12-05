-- Add RLS policy to allow users to delete emails from their competitors
CREATE POLICY "Users can delete emails from their competitors"
ON public.competitor_emails
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM competitors
    WHERE competitors.id = competitor_emails.competitor_id
    AND competitors.user_id = auth.uid()
  )
);