
CREATE OR REPLACE FUNCTION public.prevent_duplicate_messages()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM messages
    WHERE conversation_id = NEW.conversation_id
      AND role = NEW.role
      AND content = NEW.content
      AND created_at > NOW() - INTERVAL '10 seconds'
  ) THEN
    RETURN NULL; -- Skip the insert
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER check_duplicate_message
  BEFORE INSERT ON messages
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_duplicate_messages();
