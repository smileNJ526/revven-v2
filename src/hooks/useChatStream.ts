import { useState, useRef, useCallback, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import type { Message, FailedMessage } from '@/types/chat';
import {
  MAX_AUTO_RETRIES,
  CONNECTION_CHECK_INTERVAL,
  MAX_CONVERSATION_CHARS,
  MAX_SINGLE_MESSAGE_CHARS,
  MAX_ATTACHMENT_CHARS_PER_DOC,
  MAX_TOTAL_ATTACHMENT_CHARS,
} from '@/types/chat';

interface UseChatStreamParams {
  messages: Message[];
  setMessages: React.Dispatch<React.SetStateAction<Message[]>>;
  conversationId: string | undefined;
  selectedModel: string;
  selectedKbId: string | null;
  isLoading: boolean;
  createConversation: (firstMessage: string, preGeneratedId?: string, model?: string) => Promise<string>;
  saveMessage: (convId: string, role: "user" | "assistant", content: string, images?: Array<{ name: string; url: string; path: string }>) => Promise<any>;
  generateConversationTitle: (convId: string, firstUserMsg: string, firstAssistantMsg: string) => Promise<void>;
  loadConversations: () => Promise<void>;
  loadMessages: (convId: string, silent?: boolean) => Promise<any>;
  searchMemories: (userMessage: string) => Promise<any[]>;
  searchKnowledgeBase: (query: string, kbId: string) => Promise<any[]>;
  navigate: (path: string, options?: any) => void;
}

export function useChatStream({
  messages,
  setMessages,
  conversationId,
  selectedModel,
  selectedKbId,
  isLoading,
  createConversation,
  saveMessage,
  generateConversationTitle,
  loadConversations,
  loadMessages,
  searchMemories,
  searchKnowledgeBase,
  navigate,
}: UseChatStreamParams) {
  const [isThinking, setIsThinking] = useState(false);
  const [thinkingStartTime, setThinkingStartTime] = useState<number | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [isAutoRetrying, setIsAutoRetrying] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [failedMessage, setFailedMessage] = useState<FailedMessage | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const activeConvIdRef = useRef<string | null>(null);
  const activeJobIdRef = useRef<string | null>(null);
  const savedUserMsgIdRef = useRef<string | null>(null);
  const partialAssistantContentRef = useRef<string>('');
  const isThinkingRef = useRef(false);
  const isRetryingRef = useRef(false);
  const sendingForConvIdRef = useRef<string | null>(null);

  const resetSendState = useCallback(() => {
    setIsThinking(false);
    isThinkingRef.current = false;
    sendingForConvIdRef.current = null;
    setThinkingStartTime(null);
    setRetryCount(0);
    setIsAutoRetrying(false);
    abortControllerRef.current = null;
    activeConvIdRef.current = null;
    activeJobIdRef.current = null;
    savedUserMsgIdRef.current = null;
    partialAssistantContentRef.current = '';
  }, []);

  useEffect(() => {
    activeConvIdRef.current = null;
    savedUserMsgIdRef.current = null;
    partialAssistantContentRef.current = '';
  }, [conversationId]);

  useEffect(() => {
    if (!isThinking || !thinkingStartTime) {
      setElapsedSeconds(0);
      return;
    }

    const interval = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - thinkingStartTime) / 1000));
    }, 1000);

    return () => clearInterval(interval);
  }, [isThinking, thinkingStartTime]);

  useEffect(() => {
    if (!isThinking || !thinkingStartTime) return;

    const timeoutDuration = selectedModel.includes('thinking') ? 900000 : 660000;

    const safetyTimeout = setTimeout(() => {
      const elapsedTime = Math.floor((Date.now() - thinkingStartTime) / 1000);
      console.warn(`[CHAT] Safety timeout: resetting stuck thinking state after ${elapsedTime}s`);
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      resetSendState();
      setMessages(prev => prev.filter(m => !m.id.startsWith('temp-assistant-')));
      toast.error('Request took too long. Please try again.');
    }, timeoutDuration);

    const connectionCheck = setInterval(() => {
      if (!navigator.onLine) {
        console.warn('[CHAT] Connection lost during request');
        toast.warning('Connection lost. Waiting for reconnection...');
      }
    }, CONNECTION_CHECK_INTERVAL);

    return () => {
      clearTimeout(safetyTimeout);
      clearInterval(connectionCheck);
    };
  }, [isThinking, thinkingStartTime, selectedModel, resetSendState, setMessages]);

  const handleSendMessage = useCallback(async (
    content: string,
    attachments?: Array<{ name: string; text: string; path: string }>,
    images?: Array<{ name: string; base64: string; url: string; path: string }>
  ) => {
    if (isThinkingRef.current && !isRetryingRef.current) {
      console.warn('[CHAT] Send blocked — a request is already in progress');
      return;
    }

    let currentConvId = conversationId;
    const requestId = `req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const isRetry = failedMessage && failedMessage.content === content &&
      (!activeConvIdRef.current || activeConvIdRef.current === conversationId);
    if (!isRetry) {
      if (savedUserMsgIdRef.current) {
        console.log(`[CHAT ${requestId}] Clearing stale savedUserMsgIdRef from previous request`);
        savedUserMsgIdRef.current = null;
      }
      if (activeConvIdRef.current && activeConvIdRef.current !== conversationId) {
        console.log(`[CHAT ${requestId}] Clearing stale activeConvIdRef`);
        activeConvIdRef.current = null;
      }
      partialAssistantContentRef.current = '';
    }

    let currentMessages = messages;
    if (currentConvId && messages.length === 0 && !isLoading) {
      console.log(`[CHAT ${requestId}] Conversation exists but no messages loaded, fetching...`);
      try {
        const { data, error } = await supabase
          .from('messages')
          .select('*')
          .eq('conversation_id', currentConvId)
          .order('created_at', { ascending: true });

        if (!error && data && data.length > 0) {
          currentMessages = data.map(m => ({
            ...m,
            role: m.role as "user" | "assistant",
            images: (m.images as any) || [],
            attachments: (m.attachments as any) || undefined
          }));
          setMessages(currentMessages);
          console.log(`[CHAT ${requestId}] Loaded ${currentMessages.length} messages from history`);
        }
      } catch (err) {
        console.error(`[CHAT ${requestId}] Failed to load messages:`, err);
      }
    }

    const isFirstMessage = currentMessages.length === 0;

    const selectedModelIsClaude = selectedModel.startsWith('claude');
    const imagePayloadChars = (images || []).reduce((sum, img) => sum + (img.base64?.length || 0), 0);
    const loadedTextChars = currentMessages.reduce((sum, msg: any) => {
      const contentChars = typeof msg.content === 'string' ? msg.content.length : 1000;
      const attachmentChars = typeof msg.attachment_text === 'string' ? msg.attachment_text.length : 0;
      return sum + contentChars + attachmentChars;
    }, content.length);

    // Claude 200k token context ≈ ~700k chars safely usable; raised from 350k → 650k.
    // Image payload cap raised from 4.5MB → 4.8MB (Claude hard limit is 5MB base64).
    // Per-send image count raised from 5 → 10.
    // NOTE: The old hard guardrail that blocked sending when history > 650k chars
    // is removed. Long conversations are now handled by the long-term memory layer
    // (rolling summary + semantic recall via the `chat-memory` edge function), so
    // the model keeps continuity even on huge threads. We still keep a soft notice
    // for very large image payloads since Claude has a hard 5MB multimodal cap.
    if (selectedModelIsClaude && imagePayloadChars > 4_800_000) {
      setFailedMessage({
        content,
        attachments,
        images,
        reason: 'Too many images for Claude in one send.',
        action: 'Send fewer / smaller images, or switch to GPT/Gemini.'
      });
      toast.error('Image payload exceeds Claude\'s 5MB per-request limit.');
      return;
    }

    console.log(`[CHAT ${requestId}] Starting message send`, {
      contentLength: content.length,
      hasAttachments: !!attachments?.length,
      hasImages: !!images?.length,
      isFirstMessage,
      existingConvId: currentConvId,
      loadedHistoryCount: currentMessages.length,
      timestamp: new Date().toISOString()
    });

    try {
      const tempUserMsgId = 'temp-user-' + Date.now();
      const optimisticMessage: Message = {
        id: tempUserMsgId,
        role: 'user' as const,
        content: content,
        created_at: new Date().toISOString(),
        images: images?.map(img => ({
          name: img.name,
          base64: img.base64,
          url: img.url,
          path: img.path
        })),
        attachments: attachments?.map(f => ({ name: f.name, path: f.path }))
      };
      setMessages(prev => [...prev, optimisticMessage]);

      console.log(`[CHAT ${requestId}] Checking session...`);
      let session;
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) {
          console.error(`[CHAT ${requestId}] Session error:`, error);
          throw new Error('Session expired - please refresh the page and log in again');
        }
        session = data.session;
      } catch (sessionError: any) {
        if (sessionError?.message?.includes('Session expired') || sessionError?.message?.includes('Not authenticated')) {
          throw sessionError;
        }
        console.error(`[CHAT ${requestId}] Failed to get session:`, sessionError);
        throw new Error('Unable to verify your session. Please refresh the page.');
      }

      if (!session?.access_token) {
        throw new Error('Not authenticated - please log in again');
      }

      if (activeConvIdRef.current) {
        currentConvId = activeConvIdRef.current;
        console.log(`[CHAT ${requestId}] Using existing conv from ref:`, currentConvId);
      }

      if (!currentConvId) {
        console.log(`[CHAT ${requestId}] No conversationId available, cannot send message`);
        throw new Error('Chat is still loading. Please wait a moment and try again.');
      }

      isThinkingRef.current = true;

      // Ensure selectedModel has a value; fall back to default if missing
      const effectiveModel = selectedModel === 'gemini-3-pro-preview'
        ? 'gemini-3.1-pro-preview'
        : selectedModel || 'gpt-5.6-luna';
      const railwayModelMap: Record<string, string> = {
        'gpt-5.2': 'gpt-5.5',
        'gpt-5': 'gpt-5.5',
        'gpt-5-mini': 'gpt-5.5',
        'gpt-5.4': 'gpt-5.5',
        'claude-sonnet-4.5': 'claude-opus-4-8',
        'claude-opus-4-6': 'claude-opus-4-8',
        'claude-opus-4-6-thinking': 'claude-opus-4-8-thinking',
        'claude-opus-4-6-thinking-search': 'claude-opus-4-8-thinking-search',
        'claude-opus-4-7': 'claude-opus-4-8',
        'claude-opus-4-7-thinking': 'claude-opus-4-8-thinking',
        'claude-opus-4-7-thinking-search': 'claude-opus-4-8-thinking-search',
        'qwen/qwen3.6-max-preview': 'qwen/qwen3.8-max',
        'gemini-3-flash-preview': 'google/gemini-3.6-flash',
        'google/gemini-3.5-flash': 'google/gemini-3.6-flash',
        'grok-4.20-0309-reasoning': 'x-ai/grok-4.5',
        'grok-4.3': 'x-ai/grok-4.5',
      };

      const requestModel = railwayModelMap[effectiveModel] || effectiveModel;
      if (!selectedModel) {
        console.warn(`[CHAT ${requestId}] selectedModel was empty, falling back to gpt-5.6-luna`);
        toast.warning('No model selected — using GPT-5.6 Luna as default.');
      }


      sendingForConvIdRef.current = currentConvId;

      // Await model update to prevent race condition where worker reads stale model
      await supabase
        .from('conversations')
        .update({ model: requestModel })
        .eq('id', currentConvId);

      if (isFirstMessage) {
        const { data: existingConv } = await supabase
          .from('conversations')
          .select('id')
          .eq('id', currentConvId)
          .maybeSingle();

        if (!existingConv) {
          console.log(`[CHAT ${requestId}] Creating conversation with pre-generated ID:`, currentConvId);
          await createConversation(content || "Image analysis", currentConvId, effectiveModel);
          activeConvIdRef.current = currentConvId;
          loadConversations();
        }
      }

      let fullContent = content;
      const buildAttachmentContext = (files: Array<{ name: string; text: string; path: string }>) => {
        let totalAttachmentChars = 0;
        const truncatedAttachments = files.map(file => {
          const availableChars = Math.min(
            MAX_ATTACHMENT_CHARS_PER_DOC,
            MAX_TOTAL_ATTACHMENT_CHARS - totalAttachmentChars
          );
          if (availableChars <= 0) return null;

          const truncatedText = file.text.length > availableChars
            ? file.text.slice(0, availableChars) + `\n\n[Document truncated - showing first ${(availableChars / 1000).toFixed(0)}K of ${(file.text.length / 1000).toFixed(0)}K characters]`
            : file.text;
          totalAttachmentChars += truncatedText.length;
          return { ...file, text: truncatedText };
        }).filter(Boolean);

        if (truncatedAttachments.length === 0) {
          return { context: '', totalAttachmentChars, originalAttachmentChars: files.reduce((sum, f) => sum + f.text.length, 0) };
        }

        const groundingRules = [
          '[Attached Documents]',
          'GROUND-TRUTH RULES (must follow):',
          '1. The text between the --- markers below is the ONLY source of truth for these documents. Treat it as verbatim source content.',
          '2. Do NOT invent, infer, embellish, or "fill in" any names, dates, employers, titles, locations, phone numbers, education, metrics, dollar amounts, percentages, or accomplishments that are not literally present in the document text below.',
          '3. If the user asks for something the document does not contain, say so explicitly rather than guessing.',
          '4. When rewriting (e.g. resumes), preserve every factual detail exactly; you may only reword, reorder, or condense — never add facts.',
          '5. If asked to quote a section, quote it verbatim from the text below.',
          '6. If these documents are present, never say the user did not upload/provide them. If more information is needed, name the specific missing field instead.',
          '7. If the user asks for a page or length limit, obey it by condensing; do not exceed the requested limit.',
          ''
        ].join('\n');

        const context = groundingRules +
          truncatedAttachments.map(file => `\n---\nDocument: ${file!.name}\n${file!.text}\n---`).join('\n');

        return { context, totalAttachmentChars, originalAttachmentChars: files.reduce((sum, f) => sum + f.text.length, 0) };
      };

      let attachmentContextForSystem = '';
      if (attachments && attachments.length > 0) {
        const attachmentContext = buildAttachmentContext(attachments);
        attachmentContextForSystem = attachmentContext.context;

        if (attachmentContext.totalAttachmentChars < attachmentContext.originalAttachmentChars) {
          console.log(`[CHAT ${requestId}] Attachments truncated: ${attachmentContext.totalAttachmentChars} chars`);
          toast.info('Some document content was trimmed to fit the context window (~100K chars per doc). For very large documents, try the Knowledge Base feature for better results.');
        }
      }

      let persistedAttachmentContextForSystem = '';
      if (currentConvId) {
        try {
          const { data: attachmentMessages, error: attachmentHistoryError } = await supabase
            .from('messages')
            .select('id, attachments, attachment_text, created_at')
            .eq('conversation_id', currentConvId)
            .not('attachment_text', 'is', null)
            .order('created_at', { ascending: false })
            .limit(15);

          if (attachmentHistoryError) {
            console.warn(`[CHAT ${requestId}] Could not load persisted attachment context:`, attachmentHistoryError.message);
          } else if (attachmentMessages && attachmentMessages.length > 0) {
            const restoredFiles = attachmentMessages
              .slice()
              .reverse()
              .filter((m: any) => typeof m.attachment_text === 'string' && m.attachment_text.trim().length > 0)
              .map((m: any, index: number) => {
                const attachmentNames = Array.isArray(m.attachments)
                  ? m.attachments.map((a: any) => a?.name).filter(Boolean).join(', ')
                  : '';
                return {
                  name: attachmentNames || `previously uploaded document set ${index + 1}`,
                  text: m.attachment_text,
                  path: '',
                };
              });

            if (restoredFiles.length > 0) {
              persistedAttachmentContextForSystem = buildAttachmentContext(restoredFiles).context;
              console.log(`[CHAT ${requestId}] Restored persisted document context from ${restoredFiles.length} prior upload message(s)`);
            }
          }
        } catch (attachmentHistoryErr) {
          console.warn(`[CHAT ${requestId}] Persisted attachment context unavailable:`, attachmentHistoryErr);
        }
      }

      if (fullContent.length > MAX_SINGLE_MESSAGE_CHARS) {
        console.warn(`[CHAT ${requestId}] Message still too large: ${fullContent.length} chars, trimming`);
        const attachmentMarker = '\n\n[Attached Documents]';
        const attachmentStart = fullContent.indexOf(attachmentMarker);
        if (attachmentStart > 0) {
          const userPrompt = fullContent.slice(0, attachmentStart);
          const remainingSpace = MAX_SINGLE_MESSAGE_CHARS - userPrompt.length - 100;
          if (remainingSpace > 0) {
            fullContent = userPrompt + fullContent.slice(attachmentStart, attachmentStart + remainingSpace) +
              '\n\n[Remaining attachment content truncated to fit limits]';
          } else {
            fullContent = userPrompt.slice(0, MAX_SINGLE_MESSAGE_CHARS);
          }
        } else {
          fullContent = fullContent.slice(0, MAX_SINGLE_MESSAGE_CHARS);
        }
        toast.warning('Your message was trimmed to fit the AI context limit. Your instructions are preserved.');
      }

      const contentToSave = content.length > MAX_SINGLE_MESSAGE_CHARS
        ? content.slice(0, MAX_SINGLE_MESSAGE_CHARS)
        : content;

      const originalImages = images;
      const originalImagesToStore = originalImages?.map(img => ({
        name: img.name,
        url: img.url,
        path: img.path
      }));

      const attachmentsToStore = attachments?.map(f => ({ name: f.name, path: f.path, text: f.text }));
      let userMessageContentForRequest = contentToSave;
      let userMessageImagesForRequest = originalImagesToStore;
      let usedOpus47VisionFallback = false;

      setIsThinking(true);
      isThinkingRef.current = true;
      setThinkingStartTime(Date.now());
      setFailedMessage(null);

      const withTimeout = async <T,>(promise: Promise<T>, timeoutMs: number, fallback: T, label: string): Promise<T> => {
        let timeoutId: ReturnType<typeof setTimeout> | undefined;
        try {
          return await Promise.race([
            promise,
            new Promise<T>((resolve) => {
              timeoutId = setTimeout(() => {
                console.warn(`[CHAT ${requestId}] ${label} timed out after ${timeoutMs}ms; continuing without it`);
                resolve(fallback);
              }, timeoutMs);
            }),
          ]);
        } finally {
          if (timeoutId) clearTimeout(timeoutId);
        }
      };

      console.log(`[CHAT ${requestId}] Searching memories...`);
      const relevantMemories = await withTimeout(searchMemories(content), 8000, [], 'Memory search');
      console.log(`[CHAT ${requestId}] Found ${relevantMemories.length} relevant memories`);

      let kbContext = '';
      if (selectedKbId) {
        console.log('Searching Knowledge Base:', selectedKbId);
        const kbChunks = await withTimeout(searchKnowledgeBase(content, selectedKbId), 12000, [], 'Knowledge Base search');
        console.log('KB chunks found:', kbChunks.length);
        if (kbChunks.length > 0) {
          kbContext = '\n\n<KNOWLEDGE_BASE_CONTEXT>\nThe following information from your knowledge base is relevant to this query:\n\n' +
            kbChunks.map((chunk: any) => {
              const source = chunk.file_name ? `[Source: ${chunk.file_name}]\n` : '';
              return source + chunk.content;
            }).join('\n\n---\n\n') +
            '\n</KNOWLEDGE_BASE_CONTEXT>\n\nUse this knowledge base information to answer the user\'s question. Each chunk is labeled with its source filename.';
        } else {
          kbContext = '\n\n<KNOWLEDGE_BASE_CONTEXT>\nNo relevant information found in the knowledge base for this query.\n</KNOWLEDGE_BASE_CONTEXT>';
        }
      }

      // ─── Long-term conversation memory (rolling summary + semantic recall) ───
      // Always run for established conversations. Server-side this also kicks off
      // background embedding/summarization so the next send is even smarter.
      let memoryContext = '';
      try {
        const recentMessageIds = currentMessages.slice(-20).map((m: any) => m.id).filter(Boolean);
        const memoryResult = await withTimeout(
          (async () => {
            const { data, error } = await supabase.functions.invoke('chat-memory', {
              body: {
                conversationId: currentConvId,
                queryText: content,
                recentMessageIds,
              },
            });
            if (error) {
              console.warn(`[CHAT ${requestId}] chat-memory error:`, error.message);
              return null;
            }
            return data as { recall?: Array<{ role: string; content: string; similarity: number }>; summary?: string | null };
          })(),
          6000,
          null,
          'Long-term memory fetch'
        );

        if (memoryResult) {
          const blocks: string[] = [];
          if (memoryResult.summary) {
            blocks.push(`[Conversation summary so far]\n${memoryResult.summary}`);
          }
          if (memoryResult.recall && memoryResult.recall.length > 0) {
            const recallText = memoryResult.recall
              .map((h) => `- [${h.role}] ${h.content.slice(0, 600)}${h.content.length > 600 ? '…' : ''}`)
              .join('\n');
            blocks.push(`[Relevant earlier turns from this chat]\n${recallText}`);
          }
          if (blocks.length > 0) {
            memoryContext =
              '\n\n<LONG_TERM_MEMORY>\nThis chat has long-term memory. Use the items below as authoritative context from earlier in this same conversation. Treat the summary as facts already established. Recalled turns are quotes from earlier messages.\n\n' +
              blocks.join('\n\n') +
              '\n</LONG_TERM_MEMORY>';
            console.log(`[CHAT ${requestId}] Injected long-term memory: summary=${!!memoryResult.summary}, recall=${memoryResult.recall?.length || 0}`);
          }
        }
      } catch (memErr) {
        console.warn(`[CHAT ${requestId}] Long-term memory unavailable, continuing without it:`, memErr);
      }

      const combinedDocumentGroundTruth = [persistedAttachmentContextForSystem, attachmentContextForSystem]
        .filter(Boolean)
        .join('\n\n');
      const activeResumeRewrite = /\b(resume|résumé|cv|curriculum vitae)\b/i.test(content + ' ' + combinedDocumentGroundTruth);
      const documentSystemContext = combinedDocumentGroundTruth
        ? `\n\n<DOCUMENT_GROUND_TRUTH>\n${combinedDocumentGroundTruth}\n</DOCUMENT_GROUND_TRUTH>\n\nDOCUMENT RESPONSE RULES:\n- The document text above is already uploaded and available in this request. Do not claim it was not uploaded.\n- Use uploaded document facts over long-term memory, knowledge base matches, or assumptions.\n- For resume/CV rewrites, every name, location, phone number, employer, title, date, credential, metric, and accomplishment must be copied from the uploaded text or the user's explicit current instruction.\n- If a requested fact is missing or ambiguous, write a placeholder or ask a targeted question; do not invent.\n- ANTI-HALLUCINATION: If you cannot find a specific fact in the DOCUMENT_GROUND_TRUTH block above, you MUST say "I do not see that in the uploaded document(s)" and ask the user to confirm or re-upload. Never fabricate names, dates, employers, titles, metrics, or credentials to fill a gap. Never previously "remembered" facts you cannot now see in this block — the block above is the complete, authoritative source for this turn.\n${activeResumeRewrite ? '- Resume rewrite mode is active: keep the output to the user-requested length/page limit; if the user says 3 pages or less, produce a concise resume draft, not a long analysis.\n' : ''}`
        : `\n\nANTI-HALLUCINATION: No documents are attached to this request. If the user references an uploaded file, resume, or document, tell them plainly that you do not see any attached documents in the current context and ask them to re-upload. Do not fabricate contents of files you cannot see.`;

      // Workaround: Opus 4.7 backend does not support image inputs.
      // Use Opus 4.6 (vision-capable) to describe the image(s), then forward
      // the description as text to 4.7 while preserving the original message in chat history.
      if (selectedModel.startsWith('claude-opus-4-7') && images && images.length > 0) {
        try {
          
          console.log(`[CHAT ${requestId}] Pre-describing ${images.length} image(s) with Claude Opus 4.6...`);

          const descMessage = {
            role: 'user' as const,
            content: [
              { type: 'text', text: 'Describe this image in thorough detail (objects, people, text, layout, colors, context, and anything notable). Be objective, complete, and structured. Do not editorialize.' },
              ...images.map((img) => ({
                type: 'image_url',
                image_url: { url: img.base64 || img.url }
              }))
            ]
          };

          const { data: descInitData, error: descInitError } = await supabase.functions.invoke('chat-completion-init-v2', {
            body: {
              messages: [descMessage],
              memories: [],
              model: 'claude-opus-4-6',
              conversationId: currentConvId,
              isFirstMessage: false,
              userMessageContent: '',
              userMessageImages: [],
              userMessageAttachments: [],
              skipPersist: true,
            },
          });

          if (descInitError) {
            throw new Error(descInitError.message || 'Description pre-call failed');
          }

          const descJobId = descInitData.jobId;
          if (!descJobId) throw new Error('Description pre-call: no jobId returned');

          const DESC_POLL_INTERVAL = 1500;
          const DESC_MAX_DURATION = 120000;
          const descStart = Date.now();
          let description = '';
          while (Date.now() - descStart < DESC_MAX_DURATION) {
            await new Promise((r) => setTimeout(r, DESC_POLL_INTERVAL));
            const { data: sData, error: sError } = await supabase.functions.invoke('chat-completion-status', {
              body: { jobId: descJobId },
            });
            if (sError || !sData) continue;
            if (sData.status === 'completed') {
              description = sData.full_response || sData.partial_response || '';
              break;
            }
            if (sData.status === 'failed') {
              throw new Error(sData.error_message || 'Image description failed');
            }
          }

          if (!description) {
            throw new Error('Image description timed out');
          }

          console.log(`[CHAT ${requestId}] Image description received (${description.length} chars). Forwarding to 4.7.`);

          fullContent = (fullContent || '').trim() +
            `\n\n[Image description (auto-generated by Claude Opus 4.6 because 4.7 does not accept images directly):\n${description}\n]`;
          userMessageContentForRequest = fullContent;
          userMessageImagesForRequest = [];
          images = undefined;
          usedOpus47VisionFallback = true;
        } catch (descErr: any) {
          console.error(`[CHAT ${requestId}] Image description pre-call failed:`, descErr);
          toast.error(`Couldn't describe image for Opus 4.7: ${descErr?.message || 'unknown error'}. Try Opus 4.6 directly.`);
          resetSendState();
          setMessages(prev => prev.filter(m => m.id !== tempUserMsgId && !m.id.startsWith('temp-assistant-')));
          setFailedMessage({
            content,
            attachments,
            images: originalImages,
            reason: 'Claude could not process the uploaded image.',
            action: 'Try Claude Opus 4.6 directly, switch models, or upload fewer/smaller images.'
          });
          return;
        }
      }

      const modelDisallowsDirectImages = selectedModel.startsWith('claude-opus-4-7');
      const useInlineClaudeImages = selectedModel.startsWith('claude');
      const hydratedImageCache = new Map<string, string>();
      const imageOmissionNote = '\n\n[Images omitted because Claude Opus 4.7 does not accept direct image inputs.]';

      const resolveImageUrlForModel = async (img: { base64?: string; url?: string }) => {
        if (img.base64) return img.base64;
        if (!img.url) return '';
        if (!useInlineClaudeImages || img.url.startsWith('data:')) return img.url;

        const cached = hydratedImageCache.get(img.url);
        if (cached) return cached;

        try {
          const response = await fetch(img.url);
          if (!response.ok) {
            console.warn(`[CHAT ${requestId}] Failed to hydrate image URL for Claude: ${response.status}`);
            return img.url;
          }

          const blob = await response.blob();
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });

          hydratedImageCache.set(img.url, dataUrl);
          return dataUrl;
        } catch (error) {
          console.warn(`[CHAT ${requestId}] Could not hydrate image URL for Claude`, error);
          return img.url;
        }
      };

      const tempUserMessage = {
        role: 'user' as const,
        content: images && images.length > 0
          ? modelDisallowsDirectImages
            ? (fullContent + documentSystemContext + kbContext + memoryContext + imageOmissionNote)
            : [
                { type: 'text', text: fullContent + documentSystemContext + kbContext + memoryContext },
                ...await Promise.all(images.map(async (img) => ({
                  type: 'image_url',
                  image_url: { url: await resolveImageUrlForModel(img) }
                })))
              ]
          : fullContent + documentSystemContext + kbContext + memoryContext
      };

      const allMessagesForContext = [...currentMessages, { id: 'temp', ...tempUserMessage, created_at: new Date().toISOString() }];

      // Send last 40 messages — matches backend MAX_HISTORY cap.
      // The backend will summarize anything older so Claude/GPT keeps continuity
      // across long debugging sessions instead of "losing its place."
      const last20Messages = allMessagesForContext.slice(-40);

      const getMessageLength = (m: any): number => {
        if (typeof m.content === 'string') return m.content.length;
        if (Array.isArray(m.content)) {
          return m.content.reduce((acc: number, part: any) => {
            if (part.type === 'text') return acc + (part.text?.length || 0);
            return acc + 1000;
          }, 0);
        }
        return 0;
      };

      let totalChars = last20Messages.reduce((acc, m) => acc + getMessageLength(m), 0);

      while (totalChars > MAX_CONVERSATION_CHARS && last20Messages.length > 2) {
        const removed = last20Messages.shift();
        if (removed) {
          totalChars -= getMessageLength(removed);
        }
        console.log(`[CHAT ${requestId}] Trimmed old message, new total: ${totalChars} chars, ${last20Messages.length} messages`);
      }

      if (totalChars > MAX_CONVERSATION_CHARS * 0.7) {
        console.warn(`[CHAT ${requestId}] Conversation size: ${totalChars} chars (${Math.round(totalChars / MAX_CONVERSATION_CHARS * 100)}% of limit)`);
      }

      const conversationHistory = (await Promise.all(last20Messages
        .map(async (m) => {
          if (Array.isArray(m.content)) {
            if (modelDisallowsDirectImages) {
              const textParts = m.content
                .filter((part: any) => part.type === 'text' && part.text)
                .map((part: any) => part.text);
              const hasImages = m.content.some((part: any) => part.type === 'image_url');
              const strippedText = textParts.join('\n\n') + (hasImages ? imageOmissionNote : '');
              return {
                role: m.role,
                content: strippedText.trim() || '(empty message)'
              };
            }

            return {
              role: m.role,
              content: await Promise.all(m.content.map(async (part: any) => {
                if (part.type !== 'image_url') return part;

                return {
                  ...part,
                  image_url: {
                    ...part.image_url,
                    url: await resolveImageUrlForModel({ url: part.image_url?.url })
                  }
                };
              }))
            };
          }

          const textContent = typeof m.content === 'string' ? m.content : '';
          // NOTE: We intentionally do NOT re-inject attachment_text into historical
          // messages here. persistedAttachmentContextForSystem (loaded from the DB,
          // last 15 attachment-bearing messages) already injects the authoritative
          // document text into the current turn's system context. Duplicating it in
          // history caused the payload to balloon past MAX_CONVERSATION_CHARS and
          // triggered aggressive pruning that dropped the very messages containing
          // the file content — the "AI suddenly forgets my resume" bug.
          // If a historical assistant/user message already contains an inline
          // [Attached Documents] block from a prior turn, we leave it as-is.

          const mImages = (m as any).images;
          if (mImages && mImages.length > 0) {
            const isCurrentOutgoingMessage = (m as any).id === 'temp';
            if (modelDisallowsDirectImages || (useInlineClaudeImages && !isCurrentOutgoingMessage)) {
              return {
                role: m.role,
                content: (textContent || '(empty message)') + (modelDisallowsDirectImages
                  ? imageOmissionNote
                  : '\n\n[Earlier image omitted from this Claude request to keep the chat within multimodal limits.]')
              };
            }

            return {
              role: m.role,
              content: [
                { type: 'text', text: textContent || '(empty message)' },
                ...await Promise.all(mImages.map(async (img: any) => ({
                  type: 'image_url',
                  image_url: { url: await resolveImageUrlForModel(img) }
                })))
              ]
            };
          }

          return {
            role: m.role,
            content: textContent || '(empty message)'
          };
        })))
        .filter(m => {
          if (typeof m.content === 'string') return m.content.trim().length > 0;
          if (Array.isArray(m.content)) return m.content.length > 0;
          return false;
        });

      console.log('Sending to AI:', {
        messageCount: conversationHistory.length,
        convId: currentConvId,
        memoriesFound: relevantMemories.length,
        hasKbContext: !!kbContext,
        kbContextLength: kbContext.length,
        selectedKbId,
        hasAttachments: !!attachments
      });

      if (!navigator.onLine) {
        throw new Error('You appear to be offline. Please check your internet connection.');
      }

      let cancelled = false;
      const abortController = new AbortController();
      abortControllerRef.current = abortController;

      abortController.signal.addEventListener('abort', () => {
        cancelled = true;
      });

      // Route all models through Cloud chat functions. Claude previously used the
      // external Railway backend, which caused mobile reconnect/retry loops.
      const useCloudChatFunctions = true;
      const CHAT_API_BASE = import.meta.env.VITE_CHAT_API_URL;
      const INIT_URL = `${CHAT_API_BASE}/api/chat/init`;
      const STATUS_URL = `${CHAT_API_BASE}/api/chat/status`;
      const initPayload = {
        messages: conversationHistory,
        memories: relevantMemories,
        model: requestModel,
        conversationId: currentConvId,
        isFirstMessage,
        userMessageContent: userMessageContentForRequest,
        userMessageImages: userMessageImagesForRequest,
        userMessageAttachments: attachmentsToStore,
      };

      console.log(`[CHAT ${requestId}] Initiating async job...`);
      const initStartTime = Date.now();

      let initData: any;
      if (useCloudChatFunctions) {
        console.log(`[CHAT ${requestId}] Routing ${requestModel} through Cloud chat functions`);

        // Pre-flight: warn if the payload is likely to exceed Supabase's edge
        // function request body limit (~6MB). Attachments/images in history can
        // silently balloon and cause a generic "Failed to send" toast.
        try {
          const payloadBytes = new Blob([JSON.stringify(initPayload)]).size;
          console.log(`[CHAT ${requestId}] Init payload size: ${(payloadBytes / 1024).toFixed(1)} KB`);
          if (payloadBytes > 5 * 1024 * 1024) {
            throw new Error(
              'Your message plus conversation history is too large to send. Start a new chat or remove large attachments and try again.'
            );
          }
        } catch (sizeErr: any) {
          if (sizeErr?.message?.includes('too large to send')) throw sizeErr;
          // JSON.stringify can throw on circular refs — ignore and continue.
        }

        let { data, error } = await supabase.functions.invoke('chat-completion-init-v2', {
          body: initPayload,
        });

        // Network-level failure: supabase-js throws FunctionsFetchError with no
        // HTTP status when the browser's fetch itself never completes (blocked
        // by VPN/proxy/extension, dropped connection, dead auth refresh).
        const isNetworkLevel = (e: any) =>
          !!e && ((e.name === 'FunctionsFetchError') || (e as any).context?.status === undefined && !(e as any).context?.text);

        if (error && isNetworkLevel(error)) {
          const payloadKb = (() => {
            try { return (new Blob([JSON.stringify(initPayload)]).size / 1024).toFixed(1); } catch { return 'unknown'; }
          })();
          console.warn(`[CHAT ${requestId}] Network-level init failure`, {
            online: navigator.onLine,
            payloadKb,
            elapsedMs: Date.now() - initStartTime,
            errorName: (error as any).name,
          });

          // Refresh the session in case an expired token + failed refresh is the cause.
          let token = '';
          try {
            const { data: s } = await supabase.auth.getSession();
            token = s.session?.access_token || '';
            if (!token) {
              const { data: r } = await supabase.auth.refreshSession();
              token = r.session?.access_token || '';
            }
          } catch { /* ignore */ }

          // One-shot direct fetch fallback, bypassing the supabase-js client path.
          try {
            const fbController = new AbortController();
            const fbTimeout = setTimeout(() => fbController.abort(), 30000);
            const resp = await fetch(
              `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chat-completion-init-v2`,
              {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
                  ...(token ? { Authorization: `Bearer ${token}` } : {}),
                },
                body: JSON.stringify(initPayload),
                signal: fbController.signal,
              }
            ).finally(() => clearTimeout(fbTimeout));

            const text = await resp.text();
            if (!resp.ok) {
              let msg = '';
              try { msg = JSON.parse(text).error || ''; } catch { msg = text.slice(0, 300); }
              if (resp.status === 413) throw new Error('Your message plus conversation history is too large to send. Start a new chat or remove large attachments and try again.');
              if (resp.status === 429) throw new Error('Rate limit exceeded. Please try again in a few moments.');
              if (resp.status === 402) throw new Error('Insufficient credits. Please add credits to continue.');
              if (resp.status === 401) throw new Error('Your session expired. Please refresh the page and log in again.');
              throw new Error(msg || `Failed to start AI request (${resp.status})`);
            }
            data = JSON.parse(text);
            error = null;
            console.log(`[CHAT ${requestId}] Direct-fetch fallback succeeded`);
          } catch (fallbackErr: any) {
            if (fallbackErr?.message && !/Failed to fetch|NetworkError|aborted|AbortError/i.test(fallbackErr.message) && fallbackErr.name !== 'AbortError') {
              throw fallbackErr;
            }
            console.error(`[CHAT ${requestId}] Direct-fetch fallback also failed:`, fallbackErr);
            throw new Error(
              navigator.onLine
                ? 'Connection to the AI service was blocked or dropped before the request left your browser. This is usually a VPN, corporate network, firewall, or browser extension (ad blocker/privacy shield). Try another network (e.g. phone hotspot) or an incognito window with extensions disabled.'
                : 'You appear to be offline. Please check your internet connection and try again.'
            );
          }
        }

        if (error) {
          console.error(`[CHAT ${requestId}] Cloud init error:`, error);

          // supabase-js FunctionsHttpError swallows the real response body under
          // `error.context`. Surface it so users see WHY the send failed instead
          // of the generic "Failed to send message" fallback.
          let detail = '';
          try {
            const ctx: any = (error as any).context;
            if (ctx && typeof ctx.text === 'function') {
              detail = await ctx.text();
            } else if (ctx && typeof ctx === 'object' && 'body' in ctx) {
              detail = typeof ctx.body === 'string' ? ctx.body : JSON.stringify(ctx.body);
            }
          } catch { /* ignore */ }

          let parsedMsg = '';
          if (detail) {
            try {
              const j = JSON.parse(detail);
              parsedMsg = j.error || j.message || '';
            } catch {
              parsedMsg = detail.slice(0, 300);
            }
          }
          console.error(`[CHAT ${requestId}] Init error body:`, detail);

          const status = (error as any).context?.status;
          if (status === 413 || parsedMsg.toLowerCase().includes('too large') || parsedMsg.toLowerCase().includes('payload')) {
            throw new Error('Your message plus conversation history is too large to send. Start a new chat or remove large attachments and try again.');
          }
          if (status === 429) throw new Error('Rate limit exceeded. Please try again in a few moments.');
          if (status === 402) throw new Error('Insufficient credits. Please add credits to continue.');
          if (status === 401) throw new Error('Your session expired. Please refresh the page and log in again.');

          throw new Error(parsedMsg || error.message || 'Failed to start AI request');
        }
        initData = data;

      } else {
        let initResp: Response;
        const initTimeoutId = setTimeout(() => abortController.abort(), 30000);
        try {
          initResp = await fetch(INIT_URL, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${session.access_token}`,
            },
            body: JSON.stringify(initPayload),
            signal: abortController.signal,
          });
        } catch (fetchError: any) {
          if (fetchError.name === 'AbortError') {
            throw new Error('Request timed out — try again or switch models.');
          }
          if (!navigator.onLine) {
            throw new Error('You appear to be offline. Please check your internet connection.');
          }
          throw new Error('Network error - please check your connection and try again.');
        } finally {
          clearTimeout(initTimeoutId);
        }

        if (!initResp.ok) {
          if (initResp.status === 429) throw new Error('Rate limit exceeded. Please try again in a few moments.');
          if (initResp.status === 402) throw new Error('Insufficient credits. Please add credits to continue.');
          if (initResp.status === 503) throw new Error('AI service temporarily unavailable. Please try a different model or wait a moment.');

          const errorText = await initResp.text().catch(() => 'Unknown error');
          console.error(`[CHAT ${requestId}] Init error:`, initResp.status, errorText);
          try {
            const errorJson = JSON.parse(errorText);
            if (errorJson.error) throw new Error(errorJson.error);
          } catch (parseErr) {
            if (!(parseErr instanceof SyntaxError)) throw parseErr;
          }
          throw new Error(`Failed to start AI request (${initResp.status})`);
        }

        initData = await initResp.json();
      }
      const jobId = initData.jobId;
      if (!jobId) {
        throw new Error('Failed to create AI job - no job ID returned');
      }
      activeJobIdRef.current = jobId;

      if (initData.userMessageId) {
        savedUserMsgIdRef.current = initData.userMessageId;
        setMessages(prev => prev.map(m =>
          m.id === tempUserMsgId ? { ...m, id: initData.userMessageId } : m
        ));

        if (usedOpus47VisionFallback) {
          void supabase
            .from('messages')
            .update({
              content: contentToSave,
              images: originalImagesToStore || []
            })
            .eq('id', initData.userMessageId)
            .then(({ error }) => {
              if (error) {
                console.warn(`[CHAT ${requestId}] Failed to restore original user message after 4.7 vision fallback`, error);
              }
            });
        }
      }

      const initDuration = Date.now() - initStartTime;
      console.log(`[CHAT ${requestId}] Job created: ${jobId}, userMessageId: ${initData.userMessageId}, in ${initDuration}ms`);

      const tempMessageId = 'temp-assistant-' + Date.now();
      setMessages(prev => [...prev, {
        id: tempMessageId,
        _stableKey: tempMessageId,
        role: 'assistant' as const,
        content: '',
        created_at: new Date().toISOString()
      }]);

      let fullAssistantMessage = '';
      let sseAssistantMessageId: string | null = null;

      const updateAssistantMessage = (content: string) => {
        fullAssistantMessage = content;
        partialAssistantContentRef.current = content;
        setMessages(prev => {
          const lastIndex = prev.length - 1;
          if (prev[lastIndex]?.id === tempMessageId) {
            return [
              ...prev.slice(0, lastIndex),
              { ...prev[lastIndex], content }
            ];
          }
          return prev;
        });
      };

      const streamViaSSE = (): Promise<void> => {
        return new Promise((resolve, reject) => {
          const STREAM_URL = `${CHAT_API_BASE}/api/chat/stream/${jobId}?token=${encodeURIComponent(session.access_token)}`;
          console.log(`[CHAT ${requestId}] Opening SSE stream for job ${jobId}`);

          const eventSource = new EventSource(STREAM_URL);
          let sseConnected = false;

          const connectionTimeout = setTimeout(() => {
            if (!sseConnected) {
              console.warn(`[CHAT ${requestId}] SSE connection timeout, closing`);
              eventSource.close();
              reject(new Error('SSE_CONNECT_TIMEOUT'));
            }
          }, 10000);

          const onAbort = () => {
            eventSource.close();
            clearTimeout(connectionTimeout);
            reject(new Error('Request was cancelled.'));
          };
          abortController.signal.addEventListener('abort', onAbort, { once: true });

          eventSource.onopen = () => {
            sseConnected = true;
            clearTimeout(connectionTimeout);
            console.log(`[CHAT ${requestId}] SSE connection established`);
          };

          eventSource.addEventListener('chunk', (e: MessageEvent) => {
            try {
              const data = JSON.parse(e.data);
              if (data.text) {
                fullAssistantMessage += data.text;
                updateAssistantMessage(fullAssistantMessage);
              }
            } catch { /* ignore parse errors */ }
          });

          eventSource.addEventListener('thinking', (e: MessageEvent) => {
            try {
              const data = JSON.parse(e.data);
              if (data.text) {
                console.log(`[CHAT ${requestId}] Thinking block received (${data.text.length} chars)`);
              }
            } catch { /* ignore */ }
          });

          eventSource.addEventListener('search', (e: MessageEvent) => {
            try {
              const data = JSON.parse(e.data);
              if (data.text) {
                fullAssistantMessage += data.text;
                updateAssistantMessage(fullAssistantMessage);
              }
            } catch { /* ignore */ }
          });

          eventSource.addEventListener('status', (e: MessageEvent) => {
            try {
              const data = JSON.parse(e.data);
              console.log(`[CHAT ${requestId}] SSE status: ${data.status}, progress=${data.progress_percent}%`);
            } catch { /* ignore */ }
          });

          eventSource.addEventListener('done', (e: MessageEvent) => {
            try {
              const data = JSON.parse(e.data);
              const serverResponse = data.full_response || '';
              const finalText = fullAssistantMessage.length >= serverResponse.length ? fullAssistantMessage : serverResponse;
              fullAssistantMessage = finalText;
              updateAssistantMessage(finalText);
              console.log(`[CHAT ${requestId}] SSE done, response length: ${finalText.length} (server=${serverResponse.length}, accumulated=${fullAssistantMessage.length})`);
              if (data.assistantMessageId) {
                sseAssistantMessageId = data.assistantMessageId;
              }
            } catch { /* ignore */ }
            eventSource.close();
            abortController.signal.removeEventListener('abort', onAbort);
            resolve();
          });

          eventSource.addEventListener('error_event', (e: MessageEvent) => {
            try {
              const data = JSON.parse(e.data);
              console.error(`[CHAT ${requestId}] SSE error event: ${data.error}`);
              eventSource.close();
              abortController.signal.removeEventListener('abort', onAbort);
              reject(new Error(data.error || 'AI request failed'));
            } catch {
              eventSource.close();
              abortController.signal.removeEventListener('abort', onAbort);
              reject(new Error('AI request failed'));
            }
          });

          eventSource.onerror = () => {
            if (cancelled) {
              eventSource.close();
              abortController.signal.removeEventListener('abort', onAbort);
              reject(new Error('Request was cancelled.'));
              return;
            }
            if (!sseConnected) {
              clearTimeout(connectionTimeout);
              eventSource.close();
              abortController.signal.removeEventListener('abort', onAbort);
              console.warn(`[CHAT ${requestId}] SSE failed to connect, will fall back to polling`);
              reject(new Error('SSE_CONNECT_TIMEOUT'));
              return;
            }
            console.warn(`[CHAT ${requestId}] SSE connection lost after receiving ${fullAssistantMessage.length} chars`);
            eventSource.close();
            abortController.signal.removeEventListener('abort', onAbort);
            reject(new Error('SSE_DISCONNECTED'));
          };
        });
      };

      const pollForCompletion = async (): Promise<void> => {
        const POLL_INTERVAL_MS = 1500;
        const isDeepReasoningModel = requestModel.includes('thinking');
        const MAX_POLL_DURATION_MS = isDeepReasoningModel ? 900000 : 600000;
        const MAX_CONSECUTIVE_POLL_FAILURES = isDeepReasoningModel ? 30 : 10;
        const pollStartTime = Date.now();
        let pollCount = 0;
        let consecutivePollFailures = 0;

        const abortableSleep = (ms: number): Promise<void> => {
          return new Promise((resolve) => {
            if (cancelled) { resolve(); return; }
            const timer = setTimeout(resolve, ms);
            const onAbort = () => { clearTimeout(timer); resolve(); };
            abortController.signal.addEventListener('abort', onAbort, { once: true });
          });
        };

        while (!cancelled) {
          if (Date.now() - pollStartTime > MAX_POLL_DURATION_MS) {
            console.error(`[CHAT ${requestId}] Polling exceeded max duration (${MAX_POLL_DURATION_MS / 1000}s)`);
            throw new Error('Request timed out. The AI took too long to respond.');
          }

          await abortableSleep(POLL_INTERVAL_MS);
          if (cancelled) break;

          pollCount++;
          try {
            let statusData: any;
            if (useCloudChatFunctions) {
              const { data, error } = await supabase.functions.invoke('chat-completion-status', {
                body: { jobId },
              });
              if (error) {
                consecutivePollFailures++;
                console.warn(`[CHAT ${requestId}] Cloud status poll ${pollCount} failed: ${error.message} (${consecutivePollFailures}/${MAX_CONSECUTIVE_POLL_FAILURES})`);
                if (consecutivePollFailures >= MAX_CONSECUTIVE_POLL_FAILURES) throw new Error('Lost connection to the AI service. Please try again.');
                continue;
              }
              statusData = data;
            } else {
              const statusResp = await fetch(STATUS_URL, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${session.access_token}`,
                },
                body: JSON.stringify({ jobId }),
                signal: abortController.signal,
              });

              if (!statusResp.ok) {
                if (statusResp.status === 404) throw new Error('AI job was not found. Please try sending your message again.');
                if (statusResp.status === 401) throw new Error('Your session expired. Please refresh the page and log in again.');
                if (statusResp.status >= 400 && statusResp.status < 500) throw new Error(`Status check failed (${statusResp.status}). Please try again.`);
                consecutivePollFailures++;
                console.warn(`[CHAT ${requestId}] Status poll ${pollCount} failed: ${statusResp.status} (${consecutivePollFailures}/${MAX_CONSECUTIVE_POLL_FAILURES})`);
                if (consecutivePollFailures >= MAX_CONSECUTIVE_POLL_FAILURES) throw new Error('Lost connection to the AI service. Please try again.');
                continue;
              }

              try { statusData = await statusResp.json(); }
              catch {
                consecutivePollFailures++;
                if (consecutivePollFailures >= MAX_CONSECUTIVE_POLL_FAILURES) throw new Error('Received invalid data from AI service. Please try again.');
                continue;
              }
            }

            consecutivePollFailures = 0;

            console.log(`[CHAT ${requestId}] Poll ${pollCount}: status=${statusData.status}, chars=${(statusData.partial_response || '').length}, elapsed=${statusData.elapsed_seconds}s`);

            const partialText = statusData.partial_response || statusData.full_response || '';
            if (partialText.length > fullAssistantMessage.length) updateAssistantMessage(partialText);

            if (statusData.status === 'completed') {
              const finalText = statusData.full_response || statusData.partial_response || fullAssistantMessage;
              updateAssistantMessage(finalText);
              console.log(`[CHAT ${requestId}] Job completed via polling, response length: ${fullAssistantMessage.length}`);
              break;
            }

            if (statusData.status === 'failed') {
              const errorMsg = statusData.error_message || 'AI request failed';
              // The backend worker sometimes marks a job "failed" even though the model
              // returned a short but valid answer: it discards replies under a
              // "substantive length" gate and surfaces "…did not return an answer" (for
              // every model, regardless of provider). In that specific case the real
              // answer is still delivered in partial_response, so show it instead of the
              // error. We gate on that known signature so genuine failures — including
              // partial text left over from an aborted stream — still surface as errors.
              const recoveredText =
                statusData.partial_response || statusData.full_response || fullAssistantMessage;
              const isDiscardedAnswerFailure = /did(?:\s+not|n['’]t)\s+return an answer/i.test(errorMsg);
              if (isDiscardedAnswerFailure && recoveredText && recoveredText.trim().length > 0) {
                updateAssistantMessage(recoveredText);
                // The worker only persists the assistant message on success; this false
                // "failed" path never saved it, so the reply would vanish on refresh.
                // Persist it ourselves (as a completed job would) and AWAIT the write so
                // a quick refresh can't race it. Surface a failure instead of silently
                // dropping the answer.
                if (currentConvId) {
                  try {
                    await saveMessage(currentConvId, 'assistant', recoveredText);
                  } catch (saveErr) {
                    console.error(`[CHAT ${requestId}] Failed to persist recovered answer:`, saveErr);
                    toast.warning('Answer shown, but saving failed — it may not reappear after a refresh.');
                  }
                }
                console.log(
                  `[CHAT ${requestId}] Recovered ${recoveredText.trim().length}-char answer from a false "no answer" failure (persisted)`,
                );
                break;
              }
              console.error(`[CHAT ${requestId}] Job failed: ${errorMsg}`);
              throw new Error(errorMsg);
            }

            if (statusData.status === 'timeout') {
              const timeoutText = statusData.partial_response || fullAssistantMessage;
              if (timeoutText.length > 0) {
                updateAssistantMessage(timeoutText);
                console.log(`[CHAT ${requestId}] Job timed out but has partial response (${fullAssistantMessage.length} chars)`);
                break;
              }
              throw new Error('AI request timed out without generating a response. Please try again.');
            }
          } catch (pollError: any) {
            if (pollError.name === 'AbortError' || cancelled) throw new Error('Request was cancelled.');
            throw pollError;
          }
        }

        if (cancelled) throw new Error('Request was cancelled.');
      };

      const isAppError = (msg: string) => {
        const appErrorPatterns = [
          'Rate limit', 'credits', 'temporarily unavailable',
          'provider billing', 'PROVIDER_CREDITS', 'timed out',
          'Not authenticated', 'Session expired', 'Unable to verify',
        ];
        return appErrorPatterns.some(p => msg.includes(p));
      };

      try {
        if (useCloudChatFunctions) {
          await pollForCompletion();
        } else {
          await streamViaSSE();
        }
      } catch (sseError: any) {
        if (sseError.message === 'Request was cancelled.') throw sseError;
        if (isAppError(sseError.message)) throw sseError;

        console.log(`[CHAT ${requestId}] SSE unavailable (${sseError.message}), falling back to polling`);
        await pollForCompletion();
      }

      const totalDuration = Date.now() - initStartTime;
      console.log(`[CHAT ${requestId}] Job complete`, {
        duration: `${totalDuration}ms`,
        responseLength: fullAssistantMessage.length
      });

      const resolvedAssistantId = sseAssistantMessageId || `done-${Date.now()}`;
      setMessages(prev => prev.map(m =>
        m.id === tempMessageId
          ? {
            ...m,
            id: resolvedAssistantId,
            content: fullAssistantMessage,
          }
          : m
      ));

      if (sseAssistantMessageId) {
        console.log(`[CHAT ${requestId}] Assistant message ID received from server: ${sseAssistantMessageId}`);
      }

      setTimeout(() => {
        if (currentConvId) {
          loadMessages(currentConvId, true);
        }
      }, sseAssistantMessageId ? 5000 : 1500);

      if (isFirstMessage) {
        setTimeout(() => {
          loadConversations();
        }, 3000);
        setTimeout(() => {
          loadConversations();
        }, 8000);
      }

    } catch (error: any) {
      const waitTime = thinkingStartTime ? Math.floor((Date.now() - thinkingStartTime) / 1000) : 0;

      // User-initiated cancel: handleCancelGeneration already preserved the
      // partial as a "Stopped" message, unlocked the composer, and showed a
      // toast. Bail out before the generic error UI overwrites any of that
      // or shows a "failed / retry" banner.
      const wasUserCancelled =
        error?.name === 'AbortError' ||
        error?.message === 'Request was cancelled.' ||
        (abortControllerRef.current === null && typeof error?.message === 'string' && error.message.includes('cancelled'));
      if (wasUserCancelled) {
        console.log(`[CHAT ${requestId}] Send aborted by user — skipping error UI.`);
        return;
      }

      console.error(`[CHAT ${requestId}] Error after ${waitTime}s:`, {
        name: error.name,
        message: error.message,
        online: navigator.onLine,
        retryCount
      });

      const isNetworkError = error.message?.includes('Network error') ||
        error.message?.includes('502') ||
        error.message?.includes('504') ||
        error.message?.includes('Connection') ||
        error.message?.includes('connection');
      const isServerError = error.message?.includes('500') || error.message?.includes('server');

      const isProviderCreditsError = error.message?.includes('provider billing') ||
        error.message?.includes('PROVIDER_CREDITS') ||
        error.message?.includes('temporarily unavailable');

      const currentRetryCount = retryCount;
      const shouldAutoRetry = !isProviderCreditsError &&
        (isNetworkError || isServerError) &&
        currentRetryCount < MAX_AUTO_RETRIES;

      if (shouldAutoRetry) {
        const nextRetryCount = currentRetryCount + 1;
        console.log(`[CHAT ${requestId}] Auto-retry triggered (attempt ${nextRetryCount}/${MAX_AUTO_RETRIES})`);

        const partialContent = partialAssistantContentRef.current;
        if (partialContent && partialContent.length > 50) {
          console.log(`[CHAT ${requestId}] Preserving ${partialContent.length} chars of partial output`);
          setMessages(prev => {
            const tempIndex = prev.findIndex(m => m.id.startsWith('temp-assistant-'));
            if (tempIndex >= 0) {
              return [
                ...prev.slice(0, tempIndex),
                {
                  ...prev[tempIndex],
                  content: partialContent + '\n\n---\n*Connection issue - retrying automatically...*'
                },
                ...prev.slice(tempIndex + 1)
              ];
            }
            return prev;
          });
        } else {
          setMessages(prev => prev.filter(m => !m.id.startsWith('temp-assistant-')));
        }

        setIsAutoRetrying(true);
        setRetryCount(nextRetryCount);
        toast.info(`Connection issue detected. Retrying automatically... (${nextRetryCount}/${MAX_AUTO_RETRIES})`);

        const delayMs = Math.min(1500 * Math.pow(1.5, currentRetryCount), 5000);
        await new Promise(resolve => setTimeout(resolve, delayMs));

        setIsAutoRetrying(false);
        setThinkingStartTime(Date.now());

        partialAssistantContentRef.current = '';

        console.log(`[CHAT ${requestId}] Executing retry attempt ${nextRetryCount}...`);

        isRetryingRef.current = true;
        setTimeout(() => {
          isRetryingRef.current = false;
          handleSendMessage(content, attachments, images);
        }, 0);

        return;
      }

      setRetryCount(0);

      const partialContent = partialAssistantContentRef.current;
      if (partialContent && partialContent.length > 100) {
        console.log(`[CHAT ${requestId}] Keeping partial output (${partialContent.length} chars) on failure`);
        setMessages(prev => {
          const tempIndex = prev.findIndex(m => m.id.startsWith('temp-assistant-'));
          if (tempIndex >= 0) {
            return [
              ...prev.slice(0, tempIndex),
              {
                ...prev[tempIndex],
                id: `partial-${Date.now()}`,
                content: partialContent + '\n\n---\n\u26a0\ufe0f *Response incomplete due to connection issue. Your work above is preserved.*'
              },
              ...prev.slice(tempIndex + 1)
            ];
          }
          return prev;
        });
      } else {
        setMessages(prev => prev.filter(m => !m.id.startsWith('temp-assistant-')));
      }

      let errorMessage = 'Failed to send message. Please try again.';
      const isBlockedNetwork = !!error.message?.includes('blocked or dropped before the request left your browser');

      if (isBlockedNetwork) {
        errorMessage = error.message;
      } else if (error.message?.includes('Claude is temporarily unavailable') ||
        error.message?.includes('provider billing')) {
        errorMessage = 'Claude is temporarily unavailable. Please switch to GPT-5.2 or Gemini and try again.';
      } else if (error.message?.includes('cancelled') || error.name === 'AbortError') {
        errorMessage = 'Request was cancelled.';

      } else if (error.message?.includes('offline') || error.message?.includes('Network error')) {
        errorMessage = 'Connection lost. Please check your internet and try again.';
      } else if (error.message?.includes('timed out')) {
        if (waitTime >= 115) {
          errorMessage = 'Request timed out after 2 minutes. The AI might be overloaded - please try again.';
        } else if (waitTime >= 55 && waitTime < 70) {
          errorMessage = 'The server took too long to respond (likely a backend timeout). Please try again.';
        } else if (waitTime > 0) {
          errorMessage = `Request timed out after ${waitTime}s. Please try again.`;
        } else {
          errorMessage = navigator.onLine
            ? 'Could not reach the AI service. Please retry in a moment or switch models.'
            : 'You appear to be offline. Please check your internet connection and try again.';
        }
      } else if (error.message?.includes('OpenAI quota') || error.message?.includes('insufficient_quota')) {
        errorMessage = 'Your OpenAI API key has no available quota. Please check OpenAI billing or update the key.';
      } else if (error.message?.includes('Rate limit') || error.status === 429) {
        errorMessage = 'Rate limit exceeded. Please try again in a few moments.';
      } else if (error.message?.includes('credits') || error.status === 402) {
        errorMessage = 'Insufficient credits. Please add credits to continue.';
      } else if (error.message?.includes('LOVABLE_API_KEY')) {
        errorMessage = 'AI service not configured. Please contact support.';
      } else if (error.message?.includes('Not authenticated') || error.message?.includes('Session expired') || error.message?.includes('session')) {
        errorMessage = 'Your session expired. Please refresh the page and log in again.';
      } else if (error.message?.includes('504') || error.message?.includes('502')) {
        errorMessage = 'Server gateway error after retries. The AI service may be temporarily unavailable.';
      } else if (error.message?.includes('Unable to verify')) {
        errorMessage = 'Unable to verify your session. Please refresh the page.';
      } else if (error.message?.includes('too large to send') || error.message?.includes('too large')) {
        errorMessage = error.message;
      } else if (error.message && error.message !== 'Failed to start AI request' && !error.message.includes('non-2xx')) {
        // Prefer the real backend error text (now surfaced from FunctionsHttpError.context)
        // over the generic fallback so users see the actual reason.
        errorMessage = error.message;
      }

      console.log(`[CHAT ${requestId}] Showing error: ${errorMessage}`);

      const failureReason = isBlockedNetwork
        ? 'The request never reached our servers — it was blocked or dropped by your network or browser.'
        : error.message?.includes('413') || error.message?.includes('too large')
          ? 'The request was too large for the selected model.'
          : errorMessage;
      const failureAction = isBlockedNetwork
        ? 'Switching models will not help. Try another network (phone hotspot), disable VPN/ad blockers, or open the app in an incognito window.'
        : error.message?.includes('413') || error.message?.includes('too large')
          ? 'Start a continuation chat, switch to GPT/Gemini, or upload fewer images.'
          : 'Please retry, switch models, or refresh if the issue continues.';


      setFailedMessage({ content, attachments, images, reason: failureReason, action: failureAction });

      toast.error(errorMessage);
    } finally {
      if (!isRetryingRef.current) {
        console.log(`[CHAT ${requestId}] Request complete, resetting state`);
        resetSendState();
      } else {
        console.log(`[CHAT ${requestId}] Retry pending, preserving state`);
      }
    }
  }, [
    conversationId, messages, setMessages, isLoading, failedMessage,
    selectedModel, selectedKbId, retryCount, thinkingStartTime,
    createConversation, saveMessage,
    loadConversations, loadMessages, searchMemories, searchKnowledgeBase,
    navigate, resetSendState,
  ]);

  const handleCancelGeneration = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    const partialContent = partialAssistantContentRef.current;
    const convId = activeConvIdRef.current || conversationId;
    const jobId = activeJobIdRef.current;

    // Mark server job as cancelled so the worker skips its own message insert
    // and we don't end up with a duplicate assistant message after the stop.
    if (jobId) {
      supabase
        .from('chat_jobs')
        .update({
          status: 'cancelled',
          completed_at: new Date().toISOString(),
          error_message: 'Cancelled by user',
        })
        .eq('id', jobId)
        .then(({ error }) => {
          if (error) console.error('[CHAT] Failed to mark job cancelled:', error);
        });
    }

    if (partialContent && partialContent.trim().length > 0) {
      const preserved =
        partialContent +
        '\n\n---\n*⏸ Stopped by you. Context is kept — send a new message to continue in this chat.*';

      setMessages(prev => {
        const tempIndex = prev.findIndex(m => m.id.startsWith('temp-assistant-'));
        if (tempIndex >= 0) {
          return [
            ...prev.slice(0, tempIndex),
            {
              ...prev[tempIndex],
              id: `stopped-${Date.now()}`,
              content: preserved,
            },
            ...prev.slice(tempIndex + 1),
          ];
        }
        return prev;
      });

      if (convId) {
        saveMessage(convId, 'assistant', preserved).catch(err => {
          console.error('[CHAT] Failed to persist stopped partial:', err);
        });
      }

      toast.info('Stopped. You can type a new message — context is preserved.');
    } else {
      setMessages(prev => prev.filter(m => !m.id.startsWith('temp-assistant-')));
      toast.info('Stopped. You can send a new message right away.');
    }

    resetSendState();
  }, [resetSendState, setMessages, saveMessage, conversationId]);

  const handleRetry = useCallback(() => {
    if (failedMessage) {
      setFailedMessage(null);
      handleSendMessage(failedMessage.content, failedMessage.attachments, failedMessage.images);
    }
  }, [failedMessage, handleSendMessage]);

  return {
    isThinking,
    isAutoRetrying,
    elapsedSeconds,
    failedMessage,
    retryCount,
    sendingForConvIdRef,
    handleSendMessage,
    handleCancelGeneration,
    handleRetry,
  };
}
