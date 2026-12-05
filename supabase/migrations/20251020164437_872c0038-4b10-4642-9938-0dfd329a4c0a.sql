-- Create table for saved content calendars
CREATE TABLE public.content_calendars (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  project_id text NOT NULL,
  project_name text NOT NULL,
  business_name text NOT NULL,
  week_range text NOT NULL,
  calendar_data jsonb NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.content_calendars ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Users can view their own calendars"
ON public.content_calendars
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own calendars"
ON public.content_calendars
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own calendars"
ON public.content_calendars
FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own calendars"
ON public.content_calendars
FOR DELETE
USING (auth.uid() = user_id);

-- Trigger for updated_at
CREATE TRIGGER update_content_calendars_updated_at
BEFORE UPDATE ON public.content_calendars
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();