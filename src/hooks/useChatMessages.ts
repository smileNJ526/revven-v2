import { useState, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import type { Message, Conversation } from '@/types/chat';

const PAGE_SIZE = 15;
const CONVERSATIONS_PAGE_SIZE = 15;

export function useChatMessages() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [isLoadingConversations, setIsLoadingConversations] = useState(true);
  const [hasMoreConversations, setHasMoreConversations] = useState(false);
  const [isLoadingMoreConversations, setIsLoadingMoreConversations] = useState(false);
  const oldestConvTimestampRef = useRef<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const currentConvIdRef = useRef<string | null>(null);

  const loadConversations = useCallback(async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        setIsLoadingConversations(false);
        return;
      }

      const { data, error } = await supabase
        .from('conversations')
        .select('*')
        .eq('user_id', session.user.id)
        .is('deleted_at', null)
        // Prometheus history lives in its own sidebar (model='prometheus').
        .or('model.is.null,model.neq.prometheus')
        .order('updated_at', { ascending: false })
        .limit(CONVERSATIONS_PAGE_SIZE);

      if (error) throw error;
      const convs = data || [];
      setConversations(convs);
      setHasMoreConversations(convs.length >= CONVERSATIONS_PAGE_SIZE);
      oldestConvTimestampRef.current = convs.length > 0 ? convs[convs.length - 1].updated_at : null;
    } catch (error) {
      console.error('Error loading conversations:', error);
      setTimeout(() => loadConversations(), 2000);
    } finally {
      setIsLoadingConversations(false);
    }
  }, []);

  const loadOlderConversations = useCallback(async () => {
    const cursor = oldestConvTimestampRef.current;
    if (!cursor || isLoadingMoreConversations || !hasMoreConversations) return;

    setIsLoadingMoreConversations(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) return;

      const { data, error } = await supabase
        .from('conversations')
        .select('*')
        .eq('user_id', session.user.id)
        .is('deleted_at', null)
        .or('model.is.null,model.neq.prometheus')
        .lt('updated_at', cursor)
        .order('updated_at', { ascending: false })
        .limit(CONVERSATIONS_PAGE_SIZE);

      if (error) throw error;
      const older = data || [];
      setHasMoreConversations(older.length >= CONVERSATIONS_PAGE_SIZE);

      if (older.length > 0) {
        oldestConvTimestampRef.current = older[older.length - 1].updated_at;
        setConversations(prev => [...prev, ...older]);
      }
    } catch (error) {
      console.error('Error loading older conversations:', error);
    } finally {
      setIsLoadingMoreConversations(false);
    }
  }, [isLoadingMoreConversations, hasMoreConversations]);

  const loadMessages = useCallback(async (convId: string, silent = false) => {
    if (!silent) setIsLoading(true);
    const previousConvId = currentConvIdRef.current;
    currentConvIdRef.current = convId;
    try {
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .eq('conversation_id', convId)
        .order('created_at', { ascending: false })
        .limit(PAGE_SIZE);

      if (error) throw error;

      const dbMessages = (data || []).reverse().map(m => ({
        ...m,
        role: m.role as "user" | "assistant",
        images: (m.images as any) || [],
        attachments: (m.attachments as any) || undefined,
        attachment_text: (m as any).attachment_text || undefined
      }));

      setHasMoreMessages((data || []).length >= PAGE_SIZE);

      setMessages(prev => {
        // Switching conversations: never carry local state across threads.
        const prevList = previousConvId === convId ? prev : [];
        const isLocalId = (id: string) => id.startsWith('temp-') || id.startsWith('done-');

        const stableKeyMap = new Map<string, string>();
        prevList.forEach(m => {
          if (m._stableKey) stableKeyMap.set(m.id, m._stableKey);
        });

        const localMessages = prevList.filter(m => isLocalId(m.id));

        // Keep previously loaded (older-page) DB messages so a refresh of the
        // latest page never truncates or reorders the scrollback.
        const byId = new Map<string, Message>();
        prevList.filter(m => !isLocalId(m.id)).forEach(m => byId.set(m.id, m));

        dbMessages.forEach(dbMsg => {
          // A streaming message can be longer locally than the row saved mid-stream.
          const longerLocal = localMessages.find(lm =>
            lm.role === dbMsg.role &&
            dbMsg.content &&
            lm.content &&
            lm.content.length > dbMsg.content.length &&
            lm.content.startsWith(dbMsg.content.substring(0, 80))
          );
          const merged: Message = {
            ...(dbMsg as unknown as Message),
            _stableKey: stableKeyMap.get(dbMsg.id) || (dbMsg as any)._stableKey,
          };
          if (longerLocal) {
            merged.content = longerLocal.content;
            if (longerLocal._stableKey) merged._stableKey = longerLocal._stableKey;
          }
          byId.set(dbMsg.id, merged);
        });

        const dbList = Array.from(byId.values());
        const newestDbTime = dbList.reduce(
          (max, m) => (m.created_at > max ? m.created_at : max),
          ''
        );
        const dbContentPrefixes = new Set(
          dbList.map(m => `${m.role}:${m.content?.substring(0, 80)}`)
        );

        // Only keep in-flight local messages: newer than everything persisted and
        // not already represented in the DB. Stale locals from earlier turns are
        // dropped instead of being re-appended at the bottom of the thread.
        const uniqueLocalMessages = localMessages.filter(m => {
          if (dbContentPrefixes.has(`${m.role}:${m.content?.substring(0, 80)}`)) return false;
          if (newestDbTime && m.created_at <= newestDbTime) return false;
          return true;
        });

        // Always render in chronological order so nothing can jump to the end.
        const combined = [...dbList, ...uniqueLocalMessages];
        return combined
          .map((m, i) => ({ m, i }))
          .sort((a, b) =>
            a.m.created_at === b.m.created_at
              ? a.i - b.i
              : a.m.created_at < b.m.created_at ? -1 : 1
          )
          .map(({ m }) => m);
      });

      // Keep the oldest cursor we have for this conversation so refreshing the
      // latest page doesn't reset "load older" back to the newest page.
      const newPageOldest = dbMessages.length > 0 ? dbMessages[0].created_at : null;
      const existingCursor = previousConvId === convId ? oldestTimestampRef.current : null;
      oldestTimestampRef.current = existingCursor && newPageOldest
        ? (existingCursor < newPageOldest ? existingCursor : newPageOldest)
        : (newPageOldest ?? existingCursor);

    } catch (error) {
      console.error('Error loading messages:', error);

      toast.error('Failed to load messages');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const oldestTimestampRef = useRef<string | null>(null);

  const loadOlderMessages = useCallback(async () => {
    const convId = currentConvIdRef.current;
    const cursor = oldestTimestampRef.current;
    console.log(`[MESSAGES] loadOlderMessages called: convId=${convId}, cursor=${cursor}, isLoadingMore=${isLoadingMore}, hasMoreMessages=${hasMoreMessages}`);
    if (!convId || !cursor || isLoadingMore || !hasMoreMessages) return;

    setIsLoadingMore(true);
    try {
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .eq('conversation_id', convId)
        .lt('created_at', cursor)
        .order('created_at', { ascending: false })
        .limit(PAGE_SIZE);

      if (error) throw error;

      const olderMessages = (data || []).reverse().map(m => ({
        ...m,
        role: m.role as "user" | "assistant",
        images: (m.images as any) || [],
        attachments: (m.attachments as any) || undefined,
        attachment_text: (m as any).attachment_text || undefined
      }));

      setHasMoreMessages((data || []).length >= PAGE_SIZE);

      if (olderMessages.length > 0) {
        oldestTimestampRef.current = olderMessages[0].created_at;
        setMessages(prev => [...olderMessages, ...prev]);
      }
    } catch (error) {
      console.error('Error loading older messages:', error);
    } finally {
      setIsLoadingMore(false);
    }
  }, [isLoadingMore, hasMoreMessages]);

  const createConversation = useCallback(async (firstMessage: string, preGeneratedId?: string, model?: string): Promise<string> => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    const title = firstMessage.slice(0, 40) + (firstMessage.length > 40 ? '...' : '');

    const insertPayload: { user_id: string; title: string; id?: string; model?: string } = {
      user_id: user.id,
      title,
      model: model || 'gpt-5.6-luna',
    };
    if (preGeneratedId) {
      insertPayload.id = preGeneratedId;
    }

    const { data, error } = await supabase
      .from('conversations')
      .insert(insertPayload)
      .select()
      .single();

    if (error) throw error;
    return data.id;
  }, []);

  const saveMessage = useCallback(async (
    convId: string,
    role: "user" | "assistant",
    content: string,
    images?: Array<{ name: string; url: string; path: string }>
  ) => {
    const { data, error } = await supabase
      .from('messages')
      .insert({
        conversation_id: convId,
        role,
        content,
        images: images || []
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  }, []);

  const generateConversationTitle = useCallback(async (
    convId: string,
    firstUserMsg: string,
    firstAssistantMsg: string
  ) => {
    try {
      const titlePrompt = `Create a 3-5 word title for this conversation. Just return the title, nothing else.

User: ${firstUserMsg}
Assistant: ${firstAssistantMsg}

Title:`;

      const { data: functionData, error: functionError } = await supabase.functions.invoke('chat-completion', {
        body: {
          messages: [{ role: 'user', content: titlePrompt }],
          isGeneratingTitle: true
        }
      });

      if (functionError) throw functionError;

      const rawTitle = functionData?.message?.trim?.() || functionData?.content?.trim?.() || 'New Conversation';
      let title = rawTitle.slice(0, 40) + (rawTitle.length > 40 ? '...' : '');

      const { error: updateError } = await supabase
        .from('conversations')
        .update({ title })
        .eq('id', convId);

      if (updateError) throw updateError;

      await loadConversations();
    } catch (error) {
      console.error('Error generating title:', error);
    }
  }, [loadConversations]);

  const renameConversation = useCallback(async (id: string, newTitle: string) => {
    try {
      const { error } = await supabase
        .from('conversations')
        .update({ title: newTitle, updated_at: new Date().toISOString() })
        .eq('id', id);

      if (error) throw error;

      setConversations(prev => prev.map(c =>
        c.id === id ? { ...c, title: newTitle, updated_at: new Date().toISOString() } : c
      ));
      toast.success('Chat renamed');
    } catch (error) {
      console.error('Error renaming conversation:', error);
      toast.error('Failed to rename chat');
    }
  }, []);

  const deleteConversation = useCallback((id: string) => {
    setConversations(prev => prev.filter(c => c.id !== id));
  }, []);

  const copyConversation = useCallback(async () => {
    if (messages.length === 0) {
      toast.error("No messages to copy");
      return;
    }

    try {
      const conversationText = messages
        .map((msg) => {
          const role = msg.role === 'user' ? 'You' : 'Revven';
          return `${role}:\n${msg.content}\n`;
        })
        .join('\n');

      await navigator.clipboard.writeText(conversationText);
      toast.success("Conversation copied to clipboard");
    } catch (error) {
      console.error('Error copying conversation:', error);
      toast.error("Failed to copy conversation");
    }
  }, [messages]);

  const saveVoiceMessage = useCallback(async (
    role: "user" | "assistant",
    content: string,
    conversationId: string | undefined
  ) => {
    try {
      if (!conversationId) {
        console.error('No conversationId available for voice message');
        return;
      }

      const { data: existingConv } = await supabase
        .from('conversations')
        .select('id')
        .eq('id', conversationId)
        .maybeSingle();

      if (!existingConv) {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const { error: convError } = await supabase
          .from('conversations')
          .insert({
            id: conversationId,
            user_id: user.id,
            title: content.slice(0, 50) + '...',
          });

        if (convError) throw convError;
      }

      await saveMessage(conversationId, role, content);
      await loadMessages(conversationId);
    } catch (error) {
      console.error('Error saving voice message:', error);
    }
  }, [saveMessage, loadMessages]);

  return {
    conversations,
    isLoadingConversations,
    hasMoreConversations,
    isLoadingMoreConversations,
    loadOlderConversations,
    messages,
    setMessages,
    isLoading,
    hasMoreMessages,
    isLoadingMore,
    loadConversations,
    loadMessages,
    loadOlderMessages,
    createConversation,
    saveMessage,
    generateConversationTitle,
    renameConversation,
    deleteConversation,
    copyConversation,
    saveVoiceMessage,
  };
}
