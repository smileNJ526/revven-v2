-- Add brand_voice_id column to knowledge_bases table
ALTER TABLE public.knowledge_bases
ADD COLUMN IF NOT EXISTS brand_voice_id UUID REFERENCES public.brand_voices(id) ON DELETE SET NULL;

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS idx_knowledge_bases_brand_voice_id 
ON public.knowledge_bases(brand_voice_id);

-- Create function to automatically create KB entry when brand voice is completed
CREATE OR REPLACE FUNCTION public.create_kb_for_completed_brand_voice()
RETURNS TRIGGER AS $$
DECLARE
  v_count INTEGER;
  v_brand_voice RECORD;
  v_kb_exists BOOLEAN;
BEGIN
  -- Count total responses for this brand voice
  SELECT COUNT(*) INTO v_count
  FROM public.brand_voice_responses
  WHERE brand_voice_id = NEW.brand_voice_id;
  
  -- If we now have exactly 80 responses (completed)
  IF v_count = 80 THEN
    -- Check if KB already exists for this brand voice
    SELECT EXISTS(
      SELECT 1 FROM public.knowledge_bases 
      WHERE brand_voice_id = NEW.brand_voice_id
    ) INTO v_kb_exists;
    
    -- Only create if it doesn't exist
    IF NOT v_kb_exists THEN
      -- Get brand voice details
      SELECT * INTO v_brand_voice
      FROM public.brand_voices
      WHERE id = NEW.brand_voice_id;
      
      -- Create knowledge base entry
      INSERT INTO public.knowledge_bases (
        user_id,
        name,
        description,
        color,
        brand_voice_id,
        is_shared
      ) VALUES (
        v_brand_voice.user_id,
        'Brand Voice: ' || v_brand_voice.name,
        'Completed brand voice with 80 questions answered',
        '#8B5CF6',
        v_brand_voice.id,
        false
      );
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger
DROP TRIGGER IF EXISTS trigger_create_kb_on_brand_voice_complete ON public.brand_voice_responses;
CREATE TRIGGER trigger_create_kb_on_brand_voice_complete
AFTER INSERT ON public.brand_voice_responses
FOR EACH ROW
EXECUTE FUNCTION public.create_kb_for_completed_brand_voice();

-- Backfill: Create KB entries for existing completed brand voices
INSERT INTO public.knowledge_bases (user_id, name, description, color, brand_voice_id, is_shared)
SELECT DISTINCT
  bv.user_id,
  'Brand Voice: ' || bv.name,
  'Completed brand voice with 80 questions answered',
  '#8B5CF6',
  bv.id,
  false
FROM public.brand_voices bv
WHERE (
  SELECT COUNT(*) 
  FROM public.brand_voice_responses bvr 
  WHERE bvr.brand_voice_id = bv.id
) = 80
AND NOT EXISTS (
  SELECT 1 FROM public.knowledge_bases kb 
  WHERE kb.brand_voice_id = bv.id
);