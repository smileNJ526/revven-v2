-- Create table for storing trained LoRA models
CREATE TABLE public.trained_loras (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  trigger_phrase TEXT,
  lora_url TEXT NOT NULL,
  config_url TEXT,
  status TEXT NOT NULL DEFAULT 'training', -- 'training', 'completed', 'failed'
  error_message TEXT,
  training_steps INTEGER DEFAULT 2500,
  learning_rate FLOAT DEFAULT 0.00009,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  completed_at TIMESTAMP WITH TIME ZONE
);

-- Enable RLS
ALTER TABLE public.trained_loras ENABLE ROW LEVEL SECURITY;

-- Users can view their own LoRAs
CREATE POLICY "Users can view their own LoRAs"
ON public.trained_loras
FOR SELECT
USING (auth.uid() = user_id);

-- Users can create their own LoRAs
CREATE POLICY "Users can create their own LoRAs"
ON public.trained_loras
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Users can update their own LoRAs
CREATE POLICY "Users can update their own LoRAs"
ON public.trained_loras
FOR UPDATE
USING (auth.uid() = user_id);

-- Users can delete their own LoRAs
CREATE POLICY "Users can delete their own LoRAs"
ON public.trained_loras
FOR DELETE
USING (auth.uid() = user_id);

-- Create storage bucket for training images
INSERT INTO storage.buckets (id, name, public)
VALUES ('lora-training', 'lora-training', false)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for training images
CREATE POLICY "Users can upload their own training images"
ON storage.objects
FOR INSERT
WITH CHECK (
  bucket_id = 'lora-training' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can view their own training images"
ON storage.objects
FOR SELECT
USING (
  bucket_id = 'lora-training' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can delete their own training images"
ON storage.objects
FOR DELETE
USING (
  bucket_id = 'lora-training' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);