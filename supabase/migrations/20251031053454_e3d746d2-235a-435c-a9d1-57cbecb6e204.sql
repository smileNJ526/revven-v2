-- Add document file management columns to knowledge_base_documents
ALTER TABLE public.knowledge_base_documents
ADD COLUMN IF NOT EXISTS file_name TEXT,
ADD COLUMN IF NOT EXISTS file_path TEXT,
ADD COLUMN IF NOT EXISTS file_size BIGINT,
ADD COLUMN IF NOT EXISTS mime_type TEXT,
ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'pending',
ADD COLUMN IF NOT EXISTS chunk_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS error_message TEXT;

-- Make title nullable since file_name will be the primary identifier
ALTER TABLE public.knowledge_base_documents
ALTER COLUMN title DROP NOT NULL;

-- Make content nullable since documents may be processing
ALTER TABLE public.knowledge_base_documents
ALTER COLUMN content DROP NOT NULL;