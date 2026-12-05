-- Create brand_voices table
CREATE TABLE public.brand_voices (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  completion_percentage INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create brand_voice_responses table
CREATE TABLE public.brand_voice_responses (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  brand_voice_id UUID NOT NULL REFERENCES public.brand_voices(id) ON DELETE CASCADE,
  question_id INTEGER NOT NULL,
  question_text TEXT NOT NULL,
  response_text TEXT,
  audio_url TEXT,
  response_method TEXT CHECK (response_method IN ('audio', 'text')),
  answered_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(brand_voice_id, question_id)
);

-- Enable RLS
ALTER TABLE public.brand_voices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_voice_responses ENABLE ROW LEVEL SECURITY;

-- RLS Policies for brand_voices
CREATE POLICY "Users can view their own brand voices"
  ON public.brand_voices FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own brand voices"
  ON public.brand_voices FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own brand voices"
  ON public.brand_voices FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own brand voices"
  ON public.brand_voices FOR DELETE
  USING (auth.uid() = user_id);

-- RLS Policies for brand_voice_responses
CREATE POLICY "Users can view responses for their brand voices"
  ON public.brand_voice_responses FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.brand_voices
    WHERE id = brand_voice_responses.brand_voice_id
    AND user_id = auth.uid()
  ));

CREATE POLICY "Users can create responses for their brand voices"
  ON public.brand_voice_responses FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.brand_voices
    WHERE id = brand_voice_responses.brand_voice_id
    AND user_id = auth.uid()
  ));

CREATE POLICY "Users can update responses for their brand voices"
  ON public.brand_voice_responses FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM public.brand_voices
    WHERE id = brand_voice_responses.brand_voice_id
    AND user_id = auth.uid()
  ));

CREATE POLICY "Users can delete responses for their brand voices"
  ON public.brand_voice_responses FOR DELETE
  USING (EXISTS (
    SELECT 1 FROM public.brand_voices
    WHERE id = brand_voice_responses.brand_voice_id
    AND user_id = auth.uid()
  ));

-- Trigger to update updated_at
CREATE TRIGGER update_brand_voices_updated_at
  BEFORE UPDATE ON public.brand_voices
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();