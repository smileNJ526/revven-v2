-- Add new fields to suggestions table
ALTER TABLE suggestions 
ADD COLUMN IF NOT EXISTS is_priority BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS completed_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS admin_notes TEXT;

-- Create notifications table
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  related_id UUID,
  is_read BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- RLS Policies for notifications
CREATE POLICY "Users can view their own notifications"
  ON notifications FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own notifications"
  ON notifications FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Service role can insert notifications"
  ON notifications FOR INSERT
  WITH CHECK (true);

-- Create trigger function to notify users when suggestions are completed
CREATE OR REPLACE FUNCTION notify_suggestion_completed()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'completed' AND (OLD.status IS NULL OR OLD.status != 'completed') THEN
    INSERT INTO notifications (user_id, type, title, message, related_id)
    VALUES (
      NEW.user_id,
      'suggestion_completed',
      'Your Suggestion Was Completed! 🎉',
      'Great news! We''ve completed your suggestion: ' || NEW.title || 
      CASE 
        WHEN NEW.admin_notes IS NOT NULL THEN '. ' || NEW.admin_notes
        ELSE ''
      END,
      NEW.id
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Attach trigger to suggestions table
DROP TRIGGER IF EXISTS on_suggestion_completed ON suggestions;
CREATE TRIGGER on_suggestion_completed
  AFTER UPDATE ON suggestions
  FOR EACH ROW
  EXECUTE FUNCTION notify_suggestion_completed();

-- Enable realtime for notifications
ALTER PUBLICATION supabase_realtime ADD TABLE notifications;