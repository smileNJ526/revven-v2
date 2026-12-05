CREATE POLICY "Users can delete own usage logs"
ON public.usage_logs
FOR DELETE
TO authenticated
USING (user_id = auth.uid());