-- Fix search_path security issue for the function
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
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;