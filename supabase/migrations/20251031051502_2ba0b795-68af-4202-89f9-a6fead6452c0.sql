-- Create storage bucket for knowledge base documents
INSERT INTO storage.buckets (id, name, public)
VALUES ('knowledge-base-docs', 'knowledge-base-docs', false)
ON CONFLICT (id) DO NOTHING;

-- Create RLS policies for knowledge base documents bucket
CREATE POLICY "Users can upload their own KB documents"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'knowledge-base-docs' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "Users can view their own KB documents"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'knowledge-base-docs' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "Users can update their own KB documents"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'knowledge-base-docs' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "Users can delete their own KB documents"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'knowledge-base-docs' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- Create knowledge_bases table
CREATE TABLE public.knowledge_bases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  color TEXT DEFAULT '#3B82F6',
  is_shared BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.knowledge_bases ENABLE ROW LEVEL SECURITY;

-- RLS Policies for knowledge_bases
CREATE POLICY "Users can view their own knowledge bases"
ON public.knowledge_bases FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can view shared workspace knowledge bases"
ON public.knowledge_bases FOR SELECT
TO authenticated
USING (
  is_shared = true AND
  workspace_id IN (
    SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can create their own knowledge bases"
ON public.knowledge_bases FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own knowledge bases"
ON public.knowledge_bases FOR UPDATE
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own knowledge bases"
ON public.knowledge_bases FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

-- Create knowledge_base_documents table
CREATE TABLE public.knowledge_base_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kb_id UUID NOT NULL REFERENCES public.knowledge_bases(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  file_url TEXT,
  file_type TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.knowledge_base_documents ENABLE ROW LEVEL SECURITY;

-- RLS Policies for knowledge_base_documents
CREATE POLICY "Users can view documents from their KBs"
ON public.knowledge_base_documents FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM knowledge_bases kb
    WHERE kb.id = kb_id AND kb.user_id = auth.uid()
  )
);

CREATE POLICY "Users can view documents from shared workspace KBs"
ON public.knowledge_base_documents FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM knowledge_bases kb
    WHERE kb.id = kb_id 
      AND kb.is_shared = true
      AND kb.workspace_id IN (
        SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
      )
  )
);

CREATE POLICY "Users can insert documents into their KBs"
ON public.knowledge_base_documents FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM knowledge_bases kb
    WHERE kb.id = kb_id AND kb.user_id = auth.uid()
  )
);

CREATE POLICY "Users can update documents in their KBs"
ON public.knowledge_base_documents FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM knowledge_bases kb
    WHERE kb.id = kb_id AND kb.user_id = auth.uid()
  )
);

CREATE POLICY "Users can delete documents from their KBs"
ON public.knowledge_base_documents FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM knowledge_bases kb
    WHERE kb.id = kb_id AND kb.user_id = auth.uid()
  )
);

-- Create knowledge_base_chunks table with vector embeddings
CREATE TABLE public.knowledge_base_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES public.knowledge_base_documents(id) ON DELETE CASCADE,
  kb_id UUID NOT NULL REFERENCES public.knowledge_bases(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  embedding vector(1536),
  chunk_index INTEGER NOT NULL,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.knowledge_base_chunks ENABLE ROW LEVEL SECURITY;

-- RLS Policies for knowledge_base_chunks
CREATE POLICY "Users can view chunks from their KBs"
ON public.knowledge_base_chunks FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM knowledge_bases kb
    WHERE kb.id = kb_id AND kb.user_id = auth.uid()
  )
);

CREATE POLICY "Users can view chunks from shared workspace KBs"
ON public.knowledge_base_chunks FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM knowledge_bases kb
    WHERE kb.id = kb_id 
      AND kb.is_shared = true
      AND kb.workspace_id IN (
        SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
      )
  )
);

CREATE POLICY "Users can insert chunks into their KBs"
ON public.knowledge_base_chunks FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM knowledge_bases kb
    WHERE kb.id = kb_id AND kb.user_id = auth.uid()
  )
);

CREATE POLICY "Users can delete chunks from their KBs"
ON public.knowledge_base_chunks FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM knowledge_bases kb
    WHERE kb.id = kb_id AND kb.user_id = auth.uid()
  )
);

-- Create index for vector similarity search
CREATE INDEX knowledge_base_chunks_embedding_idx ON public.knowledge_base_chunks 
USING ivfflat (embedding vector_cosine_ops)
WITH (lists = 100);

-- Create index for kb_id lookups
CREATE INDEX knowledge_base_chunks_kb_id_idx ON public.knowledge_base_chunks(kb_id);

-- Create trigger for updating updated_at
CREATE TRIGGER update_knowledge_bases_updated_at
  BEFORE UPDATE ON public.knowledge_bases
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_knowledge_base_documents_updated_at
  BEFORE UPDATE ON public.knowledge_base_documents
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();