-- Add missing service role update policy for competitor_emails
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'competitor_emails' 
    AND policyname = 'Service role can update emails'
  ) THEN
    CREATE POLICY "Service role can update emails"
      ON public.competitor_emails
      FOR UPDATE
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;