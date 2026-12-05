
CREATE TABLE public.tool_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  tool_id UUID NOT NULL REFERENCES public.tools(id) ON DELETE CASCADE,
  title TEXT DEFAULT 'New Session',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE public.tool_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.tool_conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.tool_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tool_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own tool conversations"
  ON public.tool_conversations FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can manage own tool messages"
  ON public.tool_messages FOR ALL
  USING (
    conversation_id IN (
      SELECT id FROM public.tool_conversations WHERE user_id = auth.uid()
    )
  )
  WITH CHECK (
    conversation_id IN (
      SELECT id FROM public.tool_conversations WHERE user_id = auth.uid()
    )
  );

CREATE INDEX idx_tool_conversations_user_tool ON public.tool_conversations(user_id, tool_id);
CREATE INDEX idx_tool_messages_conversation ON public.tool_messages(conversation_id);

CREATE TRIGGER update_tool_conversations_updated_at
  BEFORE UPDATE ON public.tool_conversations
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
