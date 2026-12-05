import { useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { Message } from '@/types/chat';

export function useChatContext() {
  const withTimeout = useCallback(async <T,>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> => {
    const timeout = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error(`${label} timed out`)), timeoutMs);
    });
    return Promise.race([promise, timeout]);
  }, []);

  const searchMemories = useCallback(async (userMessage: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];

      const { data: embeddingData, error: embeddingError } = await withTimeout(
        supabase.functions.invoke('generate-embedding', { body: { text: userMessage } }),
        6000,
        'Memory embedding'
      );

      if (embeddingError || !embeddingData?.embedding) {
        console.error('Failed to generate embedding:', embeddingError);
        return [];
      }

      const { data: memories, error: searchError } = await supabase
        .rpc('search_memory', {
          query_embedding: embeddingData.embedding,
          user_id_param: user.id,
          match_count: 3
        });

      if (searchError) {
        console.error('Memory search failed:', searchError);
        return [];
      }

      return memories || [];
    } catch (error) {
      console.error('Error searching memories:', error);
      return [];
    }
  }, [withTimeout]);

  const searchKnowledgeBase = useCallback(async (query: string, kbId: string) => {
    try {
      const { data, error } = await withTimeout(
        supabase.functions.invoke('search-knowledge-base', { body: { query, kbId, matchCount: 200 } }),
        10000,
        'Knowledge Base search'
      );

      if (error) {
        console.error('KB search failed:', error);
        return [];
      }

      return data?.chunks || [];
    } catch (error) {
      console.error('Error searching knowledge base:', error);
      return [];
    }
  }, [withTimeout]);

  const prepareVoiceContext = useCallback(async (
    selectedKbId: string | null,
    messages: Message[]
  ) => {
    let kbContext = '';
    let memoryContext = '';

    if (selectedKbId && messages.length > 0) {
      const lastMessage = messages[messages.length - 1]?.content || '';
      try {
        const { data: kbResults } = await supabase.functions.invoke('search-knowledge-base', {
          body: { kbId: selectedKbId, query: lastMessage }
        });

        if (kbResults?.results?.length > 0) {
          kbContext = kbResults.results.map((r: any) => r.content).join('\n\n');
        }
      } catch (error) {
        console.error('Error searching KB:', error);
      }
    }

    memoryContext = '';

    return { kbContext, memoryContext };
  }, []);

  const processPendingDocuments = useCallback(async (kbId: string) => {
    try {
      const { data: pendingDocs, error } = await supabase
        .from('knowledge_base_documents')
        .select('id')
        .eq('kb_id', kbId)
        .eq('status', 'pending');

      if (error) throw error;

      if (pendingDocs && pendingDocs.length > 0) {
        console.log(`Processing ${pendingDocs.length} pending documents...`);

        for (const doc of pendingDocs) {
          const { error: processError } = await supabase.functions.invoke('process-kb-document', {
            body: { documentId: doc.id }
          });

          if (processError) {
            console.error('Failed to process document:', processError);
          }
        }
      }
    } catch (error) {
      console.error('Error checking pending documents:', error);
    }
  }, []);

  const cleanupStuckJobs = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
      const { data: stuckJobs } = await supabase
        .from('chat_jobs')
        .select('id, status, partial_response')
        .eq('user_id', user.id)
        .in('status', ['processing', 'queued'])
        .lt('created_at', tenMinutesAgo);

      if (stuckJobs && stuckJobs.length > 0) {
        console.warn(`[CHAT] Found ${stuckJobs.length} stuck job(s), auto-cleaning...`);
        for (const job of stuckJobs) {
          await supabase
            .from('chat_jobs')
            .update({
              status: job.partial_response ? 'completed' : 'failed',
              full_response: job.partial_response || null,
              error_message: job.partial_response
                ? 'Response recovered after timeout'
                : 'Job timed out. Please try again.',
              completed_at: new Date().toISOString(),
            })
            .eq('id', job.id);
        }
        console.log(`[CHAT] Cleaned up ${stuckJobs.length} stuck job(s)`);
      }
    } catch (err) {
      console.error('[CHAT] Error cleaning stuck jobs:', err);
    }
  }, []);

  return {
    searchMemories,
    searchKnowledgeBase,
    prepareVoiceContext,
    processPendingDocuments,
    cleanupStuckJobs,
  };
}
