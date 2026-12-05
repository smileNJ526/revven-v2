-- Create suggestion_comments table
CREATE TABLE public.suggestion_comments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  suggestion_id UUID NOT NULL REFERENCES public.suggestions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.suggestion_comments ENABLE ROW LEVEL SECURITY;

-- Users can view comments on their own suggestions
CREATE POLICY "Users can view comments on their suggestions"
ON public.suggestion_comments
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.suggestions
    WHERE suggestions.id = suggestion_comments.suggestion_id
    AND suggestions.user_id = auth.uid()
  )
);

-- Admins can view all comments
CREATE POLICY "Admins can view all comments"
ON public.suggestion_comments
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_roles.user_id = auth.uid()
    AND user_roles.role = 'admin'
  )
);

-- Users can create comments on their own suggestions
CREATE POLICY "Users can create comments on their suggestions"
ON public.suggestion_comments
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.suggestions
    WHERE suggestions.id = suggestion_comments.suggestion_id
    AND suggestions.user_id = auth.uid()
  )
  AND auth.uid() = user_id
);

-- Admins can create comments on any suggestion
CREATE POLICY "Admins can create comments on any suggestion"
ON public.suggestion_comments
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_roles.user_id = auth.uid()
    AND user_roles.role = 'admin'
  )
  AND auth.uid() = user_id
);

-- Create index for faster queries
CREATE INDEX idx_suggestion_comments_suggestion_id ON public.suggestion_comments(suggestion_id);
CREATE INDEX idx_suggestion_comments_created_at ON public.suggestion_comments(created_at DESC);

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.suggestion_comments;

-- Trigger to notify users when admin comments
CREATE OR REPLACE FUNCTION public.notify_user_on_admin_comment()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_admin BOOLEAN;
  v_suggestion_user_id UUID;
  v_suggestion_title TEXT;
BEGIN
  -- Check if commenter is admin
  SELECT EXISTS(
    SELECT 1 FROM user_roles
    WHERE user_id = NEW.user_id AND role = 'admin'
  ) INTO v_is_admin;
  
  -- Get suggestion details
  SELECT user_id, title INTO v_suggestion_user_id, v_suggestion_title
  FROM suggestions
  WHERE id = NEW.suggestion_id;
  
  -- If admin commented, notify the suggestion owner
  IF v_is_admin AND v_suggestion_user_id != NEW.user_id THEN
    INSERT INTO notifications (user_id, type, title, message, related_id)
    VALUES (
      v_suggestion_user_id,
      'suggestion_comment',
      'New Comment on Your Suggestion',
      'An admin replied to your suggestion: ' || v_suggestion_title,
      NEW.suggestion_id
    );
  END IF;
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_notify_user_on_admin_comment
AFTER INSERT ON public.suggestion_comments
FOR EACH ROW
EXECUTE FUNCTION public.notify_user_on_admin_comment();