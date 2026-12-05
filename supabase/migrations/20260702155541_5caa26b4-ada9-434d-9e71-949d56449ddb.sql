-- Allow users to update messages in their own conversations.
-- The messages table only had INSERT + SELECT policies, so the edge function's
-- follow-up UPDATE that persisted uploaded document text silently affected 0 rows.
CREATE POLICY "Users can update messages in their conversations"
ON public.messages
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.conversations
    WHERE conversations.id = messages.conversation_id
      AND conversations.user_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.conversations
    WHERE conversations.id = messages.conversation_id
      AND conversations.user_id = auth.uid()
  )
);

GRANT UPDATE ON public.messages TO authenticated;