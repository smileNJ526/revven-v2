-- Update function to create document with brand voice responses when KB is created
CREATE OR REPLACE FUNCTION public.create_kb_for_completed_brand_voice()
RETURNS TRIGGER AS $$
DECLARE
  v_count INTEGER;
  v_brand_voice RECORD;
  v_kb_exists BOOLEAN;
  v_kb_id UUID;
  v_doc_id UUID;
  v_responses TEXT;
  v_response RECORD;
  v_chunk_index INTEGER := 0;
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
      ) RETURNING id INTO v_kb_id;
      
      -- Create a document for the brand voice responses
      INSERT INTO public.knowledge_base_documents (
        kb_id,
        file_name,
        title,
        status,
        chunk_count
      ) VALUES (
        v_kb_id,
        v_brand_voice.name || ' - Brand Voice Responses.txt',
        v_brand_voice.name || ' Responses',
        'completed',
        80
      ) RETURNING id INTO v_doc_id;
      
      -- Insert all responses as chunks
      FOR v_response IN
        SELECT question_text, response_text, response_method
        FROM public.brand_voice_responses
        WHERE brand_voice_id = NEW.brand_voice_id
        ORDER BY answered_at
      LOOP
        INSERT INTO public.knowledge_base_chunks (
          kb_id,
          document_id,
          chunk_index,
          content
        ) VALUES (
          v_kb_id,
          v_doc_id,
          v_chunk_index,
          'Q: ' || v_response.question_text || E'\n\nA: ' || 
          COALESCE(v_response.response_text, '[Audio/Voice response - Method: ' || v_response.response_method || ']')
        );
        
        v_chunk_index := v_chunk_index + 1;
      END LOOP;
      
      -- Update document with actual chunk count
      UPDATE public.knowledge_base_documents
      SET chunk_count = v_chunk_index
      WHERE id = v_doc_id;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public';

-- Backfill existing completed brand voices with documents
DO $$
DECLARE
  v_kb RECORD;
  v_doc_id UUID;
  v_response RECORD;
  v_chunk_index INTEGER;
  v_brand_voice RECORD;
BEGIN
  -- Loop through all KBs that have a brand_voice_id but no documents
  FOR v_kb IN
    SELECT kb.id as kb_id, kb.brand_voice_id, kb.user_id
    FROM public.knowledge_bases kb
    WHERE kb.brand_voice_id IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM public.knowledge_base_documents
        WHERE kb_id = kb.id
      )
  LOOP
    -- Get brand voice details
    SELECT * INTO v_brand_voice
    FROM public.brand_voices
    WHERE id = v_kb.brand_voice_id;
    
    -- Check if this brand voice has 80 responses (is completed)
    IF (SELECT COUNT(*) FROM public.brand_voice_responses WHERE brand_voice_id = v_kb.brand_voice_id) = 80 THEN
      -- Create document
      INSERT INTO public.knowledge_base_documents (
        kb_id,
        file_name,
        title,
        status,
        chunk_count
      ) VALUES (
        v_kb.kb_id,
        v_brand_voice.name || ' - Brand Voice Responses.txt',
        v_brand_voice.name || ' Responses',
        'completed',
        80
      ) RETURNING id INTO v_doc_id;
      
      -- Insert all responses as chunks
      v_chunk_index := 0;
      FOR v_response IN
        SELECT question_text, response_text, response_method
        FROM public.brand_voice_responses
        WHERE brand_voice_id = v_kb.brand_voice_id
        ORDER BY answered_at
      LOOP
        INSERT INTO public.knowledge_base_chunks (
          kb_id,
          document_id,
          chunk_index,
          content
        ) VALUES (
          v_kb.kb_id,
          v_doc_id,
          v_chunk_index,
          'Q: ' || v_response.question_text || E'\n\nA: ' || 
          COALESCE(v_response.response_text, '[Audio/Voice response - Method: ' || v_response.response_method || ']')
        );
        
        v_chunk_index := v_chunk_index + 1;
      END LOOP;
      
      -- Update document with actual chunk count
      UPDATE public.knowledge_base_documents
      SET chunk_count = v_chunk_index
      WHERE id = v_doc_id;
    END IF;
  END LOOP;
END $$;