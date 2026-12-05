-- Add service role policy for knowledge_base_chunks to allow edge function to insert chunks

CREATE POLICY "Service role can manage chunks"
ON knowledge_base_chunks
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);