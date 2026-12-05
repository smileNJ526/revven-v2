-- Create trigger function to update forum_category thread_count
CREATE OR REPLACE FUNCTION public.update_forum_category_thread_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE forum_categories
    SET thread_count = thread_count + 1
    WHERE id = NEW.category_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE forum_categories
    SET thread_count = thread_count - 1
    WHERE id = OLD.category_id;
    RETURN OLD;
  ELSIF TG_OP = 'UPDATE' AND OLD.category_id != NEW.category_id THEN
    -- Thread moved to different category
    UPDATE forum_categories
    SET thread_count = thread_count - 1
    WHERE id = OLD.category_id;
    UPDATE forum_categories
    SET thread_count = thread_count + 1
    WHERE id = NEW.category_id;
    RETURN NEW;
  END IF;
  RETURN NULL;
END;
$$;

-- Create triggers on forum_threads table
CREATE TRIGGER on_thread_insert
  AFTER INSERT ON forum_threads
  FOR EACH ROW
  EXECUTE FUNCTION update_forum_category_thread_count();

CREATE TRIGGER on_thread_delete
  AFTER DELETE ON forum_threads
  FOR EACH ROW
  EXECUTE FUNCTION update_forum_category_thread_count();

CREATE TRIGGER on_thread_update
  AFTER UPDATE ON forum_threads
  FOR EACH ROW
  EXECUTE FUNCTION update_forum_category_thread_count();

-- Fix existing thread counts
UPDATE forum_categories fc
SET thread_count = (
  SELECT COUNT(*)
  FROM forum_threads ft
  WHERE ft.category_id = fc.id
);