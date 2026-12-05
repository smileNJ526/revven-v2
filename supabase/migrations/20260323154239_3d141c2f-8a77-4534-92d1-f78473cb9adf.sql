
CREATE TABLE public.persona_projects (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  industry TEXT,
  product_service TEXT,
  price_point TEXT,
  target_market TEXT,
  current_insights TEXT,
  geo_focus TEXT,
  generated_content TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.persona_projects ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own persona projects"
  ON public.persona_projects FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own persona projects"
  ON public.persona_projects FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own persona projects"
  ON public.persona_projects FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);
