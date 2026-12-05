-- Function to create default knowledge base for Pro/Beast users
CREATE OR REPLACE FUNCTION public.create_default_kb_for_user(_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only create if user doesn't already have a KB
  IF NOT EXISTS (
    SELECT 1 FROM knowledge_bases WHERE user_id = _user_id
  ) THEN
    INSERT INTO knowledge_bases (user_id, name, description, color)
    VALUES (
      _user_id,
      'My Knowledge Base',
      'Your default knowledge base for storing documents and information',
      '#3B82F6'
    );
  END IF;
END;
$$;

-- Trigger function to auto-create KB when user gets Pro/Beast role
CREATE OR REPLACE FUNCTION public.auto_create_kb_on_role_grant()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only for elite_member or beast roles
  IF NEW.role IN ('elite_member'::app_role, 'beast'::app_role) THEN
    PERFORM public.create_default_kb_for_user(NEW.user_id);
  END IF;
  RETURN NEW;
END;
$$;

-- Create trigger on user_roles table
DROP TRIGGER IF EXISTS trigger_auto_create_kb_on_role_grant ON user_roles;
CREATE TRIGGER trigger_auto_create_kb_on_role_grant
  AFTER INSERT ON user_roles
  FOR EACH ROW
  EXECUTE FUNCTION auto_create_kb_on_role_grant();

-- Backfill: Create KBs for all existing Pro/Beast users who don't have one
DO $$
DECLARE
  user_record RECORD;
  created_count INTEGER := 0;
BEGIN
  FOR user_record IN
    SELECT DISTINCT ur.user_id
    FROM user_roles ur
    WHERE ur.role IN ('elite_member'::app_role, 'beast'::app_role)
    AND NOT EXISTS (
      SELECT 1 FROM knowledge_bases kb WHERE kb.user_id = ur.user_id
    )
  LOOP
    INSERT INTO knowledge_bases (user_id, name, description, color)
    VALUES (
      user_record.user_id,
      'My Knowledge Base',
      'Your default knowledge base for storing documents and information',
      '#3B82F6'
    );
    created_count := created_count + 1;
  END LOOP;
  
  RAISE NOTICE 'Created % default knowledge bases for Pro/Beast users', created_count;
END;
$$;