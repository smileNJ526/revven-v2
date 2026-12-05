import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate, useParams, useLocation } from "react-router";
import { ChatMessage } from "@/components/chat/ChatMessage";
import { ChatInput } from "@/components/chat/ChatInput";
import { ChatSidebar } from "@/components/chat/ChatSidebar";
import { EmptyState } from "@/components/chat/EmptyState";
import { VoiceInterface } from "@/components/chat/VoiceInterface";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ArrowUpCircle, Loader2, MessageSquare, Mic, Phone, XCircle, RefreshCw, SplitSquareHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ChatLayout } from "@/layouts/ChatLayout";
import { MAX_AUTO_RETRIES } from "@/types/chat";
import { useChatMessages } from "@/hooks/useChatMessages";
import { useChatContext } from "@/hooks/useChatContext";
import { useChatStream } from "@/hooks/useChatStream";
import { supabase } from "@/integrations/supabase/client";

const DEPRECATED_MODEL_MAP: Record<string, string> = {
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

const normalizeSelectedModel = (model: string | null) => {
  const m = model || 'gpt-5.6-luna';
  return DEPRECATED_MODEL_MAP[m] || m;
};


export default function Chat() {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const isValidUUID = (id: string) =>
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

  useEffect(() => {
    if (!conversationId || !isValidUUID(conversationId)) {
      const newId = crypto.randomUUID();
      navigate(`/chat/${newId}`, { replace: true });
    }
  }, [conversationId, navigate]);

  const [initialPrompt, setInitialPrompt] = useState<string | null>(null);
  const [selectedModel, setSelectedModel] = useState(() => {
    try { localStorage.removeItem('revven-selected-model'); } catch { /* ignore storage errors */ }
    return 'gpt-5.6-luna';
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectedKbId, setSelectedKbId] = useState<string | null>(null);
  const [mode, setMode] = useState<'text' | 'voice'>('text');
  const [isLoadingChat, setIsLoadingChat] = useState(false);
  const [isAnimationIdle, setIsAnimationIdle] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const topSentinelRef = useRef<HTMLDivElement>(null);
  const isPrependingRef = useRef(false);
  const userScrolledUpRef = useRef(false);
  const scrollAreaViewportRef = useRef<HTMLElement | null>(null);
  const [needsAutoScroll, setNeedsAutoScroll] = useState(false);
  const autoScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showThinkingIndicator, setShowThinkingIndicator] = useState(false);
  const [rememberCooldown, setRememberCooldown] = useState(false);
  const prevIsThinkingRef = useRef(false);
  const thinkingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevConvIdRef = useRef<string | undefined>(undefined);

  const handleAnimationIdle = useCallback((idle: boolean) => {
    setIsAnimationIdle(idle);
  }, []);

  const {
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
  } = useChatMessages();

  const {
    searchMemories,
    searchKnowledgeBase,
    prepareVoiceContext,
    processPendingDocuments,
    cleanupStuckJobs,
  } = useChatContext();

  const {
    isThinking,
    isAutoRetrying,
    elapsedSeconds,
    failedMessage,
    retryCount,
    sendingForConvIdRef,
    handleSendMessage,
    handleCancelGeneration,
    handleRetry,
  } = useChatStream({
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
  });

  useEffect(() => {
    if (prevIsThinkingRef.current && !isThinking) {
      setRememberCooldown(true);
      const timer = setTimeout(() => setRememberCooldown(false), 2000);
      return () => clearTimeout(timer);
    }
    prevIsThinkingRef.current = isThinking;
  }, [isThinking]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (!conversationId || !isValidUUID(conversationId)) return;
    (async () => {
      try {
      const { data } = await supabase
          .from('conversations')
          .select('model, kb_id')
          .eq('id', conversationId)
          .maybeSingle();
        if (data?.model) {
          setSelectedModel(data.model);
          // Restore persisted KB selection
          setSelectedKbId(data.kb_id || null);
          return;
        }

        const { data: jobData } = await supabase
          .from('chat_jobs')
          .select('model')
          .eq('conversation_id', conversationId)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (jobData?.model) {
          setSelectedModel(jobData.model);
          supabase.from('conversations').update({ model: jobData.model }).eq('id', conversationId).then(() => {});
          return;
        }

        setSelectedModel('gpt-5.6-luna');
      } catch { /* ignore model restore errors */ }
    })();
  }, [conversationId]);

  useEffect(() => {
    if (sendingForConvIdRef.current === conversationId) return;

    if (!conversationId || !isValidUUID(conversationId)) {
      setMessages([]);
      setIsLoadingChat(false);
      return;
    }

    setIsLoadingChat(true);
    let cancelled = false;
    (async () => {
      try {
        const { data } = await supabase
          .from('conversations')
          .select('id')
          .eq('id', conversationId)
          .maybeSingle();

        if (cancelled) return;

        if (data) {
          await loadMessages(conversationId);
        } else {
          setMessages([]);
        }
      } catch {
        if (!cancelled) setMessages([]);
      } finally {
        if (!cancelled) setIsLoadingChat(false);
      }
    })();

    return () => { cancelled = true; };
  }, [conversationId]);

  useEffect(() => {
    cleanupStuckJobs();
  }, [cleanupStuckJobs]);

  useEffect(() => {
    if (!isThinking) setIsAnimationIdle(false);
  }, [isThinking]);

  useEffect(() => {
    if (isThinking) {
      const lastMsg = messages[messages.length - 1];
      const hasAssistantContent = lastMsg?.role === 'assistant' && lastMsg?.content;
      if (hasAssistantContent) {
        thinkingTimerRef.current = setTimeout(() => {
          setShowThinkingIndicator(true);
        }, 1500);
      } else {
        setShowThinkingIndicator(true);
      }
    } else {
      if (thinkingTimerRef.current) {
        clearTimeout(thinkingTimerRef.current);
        thinkingTimerRef.current = null;
      }
      setShowThinkingIndicator(false);
    }
    return () => {
      if (thinkingTimerRef.current) {
        clearTimeout(thinkingTimerRef.current);
        thinkingTimerRef.current = null;
      }
    };
  }, [isThinking]);

  const prevMessageCountRef = useRef(0);

  useEffect(() => {
    if (isPrependingRef.current) {
      isPrependingRef.current = false;
      prevMessageCountRef.current = messages.length;
      return;
    }
    const isNewMessage = messages.length !== prevMessageCountRef.current;
    prevMessageCountRef.current = messages.length;

    if (isNewMessage) {
      userScrolledUpRef.current = false;
      messagesEndRef.current?.scrollIntoView({ behavior: "auto" });
    }
  }, [messages, isThinking]);

  useEffect(() => {
    const viewport = scrollAreaViewportRef.current;
    if (!viewport) return;

    const handleScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = viewport;
      const distanceFromBottom = scrollHeight - scrollTop - clientHeight;
      userScrolledUpRef.current = distanceFromBottom > 80;
    };

    viewport.addEventListener('scroll', handleScroll, { passive: true });
    return () => viewport.removeEventListener('scroll', handleScroll);
  }, [messages.length > 0]);

  useEffect(() => {
    if (isThinking) {
      if (autoScrollTimerRef.current) {
        clearTimeout(autoScrollTimerRef.current);
        autoScrollTimerRef.current = null;
      }
      setNeedsAutoScroll(true);
    } else {
      autoScrollTimerRef.current = setTimeout(() => {
        setNeedsAutoScroll(false);
      }, 5000);
    }
    return () => {
      if (autoScrollTimerRef.current) {
        clearTimeout(autoScrollTimerRef.current);
        autoScrollTimerRef.current = null;
      }
    };
  }, [isThinking]);

  useEffect(() => {
    if (!needsAutoScroll) return;

    const interval = setInterval(() => {
      if (!userScrolledUpRef.current && messagesEndRef.current) {
        messagesEndRef.current.scrollIntoView({ behavior: "auto" });
      }
    }, 100);

    return () => clearInterval(interval);
  }, [needsAutoScroll]);

  // Keyboard scroll: arrow keys / PageUp / PageDown / Home / End scroll the chat
  // viewport even when focus is not on the message area. Skipped while typing
  // in inputs, textareas, contenteditable, or when modifier keys are held.
  useEffect(() => {
    const handleKeyScroll = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      const isTyping =
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        target?.isContentEditable;
      if (isTyping) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const vp = scrollAreaViewportRef.current;
      if (!vp) return;

      const lineStep = 60;
      const pageStep = Math.max(vp.clientHeight - 80, 200);

      let handled = true;
      switch (e.key) {
        case "ArrowDown":
          vp.scrollBy({ top: lineStep, behavior: "smooth" });
          break;
        case "ArrowUp":
          vp.scrollBy({ top: -lineStep, behavior: "smooth" });
          break;
        case "PageDown":
          vp.scrollBy({ top: pageStep, behavior: "smooth" });
          break;
        case "PageUp":
          vp.scrollBy({ top: -pageStep, behavior: "smooth" });
          break;
        case "Home":
          vp.scrollTo({ top: 0, behavior: "smooth" });
          break;
        case "End":
          vp.scrollTo({ top: vp.scrollHeight, behavior: "smooth" });
          break;
        default:
          handled = false;
      }
      if (handled) e.preventDefault();
    };

    window.addEventListener("keydown", handleKeyScroll);
    return () => window.removeEventListener("keydown", handleKeyScroll);
  }, []);

  useEffect(() => {
    const sentinel = topSentinelRef.current;
    if (!sentinel || !hasMoreMessages) return;

    const viewport = sentinel.closest('[data-radix-scroll-area-viewport]') as HTMLElement | null
      || scrollAreaViewportRef.current;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !isLoadingMore) {
          const prevHeight = viewport?.scrollHeight || 0;
          isPrependingRef.current = true;

          loadOlderMessages().then(() => {
            requestAnimationFrame(() => {
              if (viewport) {
                const newHeight = viewport.scrollHeight;
                viewport.scrollTop += newHeight - prevHeight;
              }
            });
          });
        }
      },
      { root: viewport, threshold: 0.1 }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMoreMessages, isLoadingMore, loadOlderMessages]);

  useEffect(() => {
    if (location.state?.initialPrompt) {
      setInitialPrompt(location.state.initialPrompt);
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  useEffect(() => {
    if (selectedKbId) {
      processPendingDocuments(selectedKbId);
    }
  }, [selectedKbId, processPendingDocuments]);

  const handleNewChat = () => {
    const newId = crypto.randomUUID();
    navigate(`/chat/${newId}`);
    setSidebarOpen(false);
  };

  const handleSelectConversation = (id: string) => {
    navigate(`/chat/${id}`);
    setSidebarOpen(false);
  };

  const handleStartContinuation = () => {
    const activeTitle = conversations.find(c => c.id === conversationId)?.title || 'Long conversation';
    const recentContext = messages.slice(-8).map(msg => `${msg.role === 'user' ? 'User' : 'Revven'}: ${msg.content.slice(0, 700)}`).join('\n\n');
    const prompt = `Continue my previous chat titled "${activeTitle}". The original thread became very long, so use this recent context and help me continue cleanly.\n\nRecent context:\n${recentContext}`;
    navigate(`/chat/${crypto.randomUUID()}`, { state: { initialPrompt: prompt } });
  };

  return (
    <ChatLayout
      sidebar={
        <ChatSidebar
          conversations={conversations}
          isLoadingConversations={isLoadingConversations}
          hasMoreConversations={hasMoreConversations}
          isLoadingMoreConversations={isLoadingMoreConversations}
          onLoadMoreConversations={loadOlderConversations}
          activeConversationId={conversationId || null}
          onNewChat={handleNewChat}
          onSelectConversation={handleSelectConversation}
          onDeleteConversation={deleteConversation}
          onRenameConversation={renameConversation}
          isOpen={sidebarOpen}
          onToggle={() => setSidebarOpen(!sidebarOpen)}
          selectedModel={selectedModel}
          onModelChange={(m: string) => { setSelectedModel(m); }}
        />
      }
    >
      <div className="flex-1 flex flex-col min-h-0">
        <Tabs value={mode} onValueChange={(v) => setMode(v as 'text' | 'voice')} className="flex-1 flex flex-col min-h-0">

          <TabsContent value="text" className="flex-1 flex flex-col m-0 min-h-0 data-[state=inactive]:hidden">
            <div className="flex-1 overflow-hidden">
              {(isLoading || isLoadingChat) ? (
                <div className="h-full flex items-center justify-center">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              ) : messages.length === 0 ? (
                <div className="h-full">
                  <EmptyState onSuggestionClick={handleSendMessage} />
                </div>
              ) : (
                <ScrollArea className="h-full" ref={(node: any) => {
                  if (node) {
                    const vp = node.querySelector?.('[data-radix-scroll-area-viewport]') as HTMLElement | null;
                    if (vp) scrollAreaViewportRef.current = vp;
                  }
                }}>
                  <div className="max-w-4xl mx-auto w-full px-4 py-4">
                    {hasMoreMessages && (
                      <div ref={topSentinelRef} className="py-3">
                        {isLoadingMore ? (
                          <div className="flex justify-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
                        ) : (
                          <button
                            onClick={() => loadOlderMessages()}
                            className="mx-auto flex max-w-md items-center justify-center gap-2 rounded-lg border border-border bg-muted/60 px-4 py-3 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-muted"
                            data-testid="button-load-earlier"
                          >
                            <ArrowUpCircle className="h-4 w-4" />
                            Load earlier messages from this long chat
                          </button>
                        )}
                      </div>
                    )}
                    {hasMoreMessages && (
                      <div className="mx-auto mb-4 max-w-3xl rounded-lg border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div>
                            <p className="font-medium text-foreground">Long conversation detected</p>
                            <p>Older messages are still available. Load earlier messages above, or start a continuation chat to avoid model size limits.</p>
                          </div>
                          <Button variant="outline" size="sm" onClick={handleStartContinuation} className="gap-2 shrink-0">
                            <SplitSquareHorizontal className="h-4 w-4" />
                            Continue in new chat
                          </Button>
                        </div>
                      </div>
                    )}
                    {messages.map((message, index) => {
                      const isLastAssistant =
                        isThinking &&
                        index === messages.length - 1 &&
                        message.role === 'assistant';
                      return (
                        <ChatMessage
                          key={message._stableKey || message.id}
                          role={message.role}
                          content={message.content}
                          messageId={message.id}
                          conversationId={conversationId}
                          timestamp={message.created_at}
                          images={message.images}
                          attachments={message.attachments}
                          isStreaming={isLastAssistant}
                          isAnimationIdle={isLastAssistant ? isAnimationIdle : false}
                          onAnimationIdle={isLastAssistant ? handleAnimationIdle : undefined}
                          onStopGenerating={isLastAssistant ? handleCancelGeneration : undefined}
                          rememberCooldown={rememberCooldown}
                          streamingMeta={isLastAssistant ? {
                            elapsedSeconds,
                            isAutoRetrying,
                            retryCount,
                            maxRetries: MAX_AUTO_RETRIES
                          } : undefined}
                        />
                      );
                    })}

                    {showThinkingIndicator && (() => {
                      const lastMsg = messages[messages.length - 1];
                      const hasNoContent = !lastMsg || lastMsg.role !== 'assistant' || !lastMsg.content;
                      if (!hasNoContent) return null;

                      return (
                        <div className="flex items-start gap-3 px-3 sm:px-6 py-3 sm:py-4">
                          <div className="h-9 w-9 rounded-full bg-muted hidden sm:flex items-center justify-center flex-shrink-0">
                            <span className="text-sm font-medium text-muted-foreground">R</span>
                          </div>
                          <div className="flex flex-col gap-1.5 pt-1.5">
                            <div className="flex items-center gap-3">
                              <div className="flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full bg-muted-foreground/60 animate-bounce" style={{ animationDelay: '0ms' }} />
                                <span className="w-2 h-2 rounded-full bg-muted-foreground/60 animate-bounce" style={{ animationDelay: '150ms' }} />
                                <span className="w-2 h-2 rounded-full bg-muted-foreground/60 animate-bounce" style={{ animationDelay: '300ms' }} />
                              </div>
                              <span className="text-sm text-muted-foreground">
                                {isAutoRetrying
                                  ? `Reconnecting... (retry ${retryCount}/${MAX_AUTO_RETRIES})`
                                  : elapsedSeconds >= 30
                                    ? `Still working... ${Math.floor(elapsedSeconds / 60) > 0 ? `${Math.floor(elapsedSeconds / 60)}m ${elapsedSeconds % 60}s` : `${elapsedSeconds}s`}`
                                    : 'Revven is thinking...'}
                              </span>
                            </div>
                            {isAutoRetrying && (
                              <span className="text-xs text-amber-500 flex items-center gap-1">
                                <RefreshCw className="h-3 w-3 animate-spin" />
                                Connection issue detected. Auto-retrying...
                              </span>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={handleCancelGeneration}
                              className="h-7 px-2 text-xs gap-1 text-muted-foreground hover:text-destructive w-fit"
                              data-testid="button-cancel-generation"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Cancel
                            </Button>
                          </div>
                        </div>
                      );
                    })()}

                    {!isThinking && failedMessage && (
                      <div className="flex gap-4 px-4 py-4 bg-destructive/10 border border-destructive/20 rounded-lg mx-4">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between w-full">
                          <div className="text-sm">
                            <p className="font-medium text-destructive">{failedMessage.reason || 'Message failed to send'}</p>
                            {failedMessage.action && <p className="text-muted-foreground mt-1">{failedMessage.action}</p>}
                          </div>
                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={handleStartContinuation}
                              className="h-8 px-3 text-sm gap-2"
                            >
                              <SplitSquareHorizontal className="h-3.5 w-3.5" />
                              New continuation
                            </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={handleRetry}
                            className="h-8 px-3 text-sm gap-2 border-destructive/30 hover:bg-destructive/10"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            Retry
                          </Button>
                          </div>
                        </div>
                      </div>
                    )}

                    <div ref={messagesEndRef} />
                  </div>
                </ScrollArea>
              )}
            </div>

            <ChatInput
              onSend={handleSendMessage}
              disabled={isThinking || isLoadingChat}
              placeholder={conversationId ? "Message Revven..." : "Start a new conversation..."}
              initialValue={initialPrompt}
              onInitialValueUsed={() => setInitialPrompt(null)}
              selectedModel={selectedModel}
              onModelChange={(m: string) => { setSelectedModel(m); }}
              selectedKbId={selectedKbId}
              onKbSelect={(kbId: string | null) => {
                setSelectedKbId(kbId);
                // Persist KB selection to the conversation record
                if (conversationId && isValidUUID(conversationId)) {
                  supabase.from('conversations').update({ kb_id: kbId }).eq('id', conversationId).then(() => {});
                }
              }}
              onCopyChat={copyConversation}
              hasMessages={messages.length > 0}
              tabsElement={
                <TabsList>
                  <TabsTrigger value="text" className="gap-1.5 px-2.5 text-xs h-8 rounded-md" data-testid="tab-text">
                    <MessageSquare className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Text</span>
                  </TabsTrigger>
                  <TabsTrigger value="voice" className="gap-1.5 px-2.5 text-xs h-8 rounded-md" data-testid="tab-voice">
                    <Phone className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Voice</span>
                  </TabsTrigger>
                </TabsList>
              }
            />
          </TabsContent>

          <TabsContent value="voice" className="flex-1 m-0 min-h-0 data-[state=inactive]:hidden">
            <VoiceInterface
              conversationId={conversationId}
              existingMessages={messages}
              selectedKbId={selectedKbId}
              onSaveMessage={(role, content) => saveVoiceMessage(role, content, conversationId)}
              onPrepareContext={() => prepareVoiceContext(selectedKbId, messages)}
              onBackToTextChat={() => setMode('text')}
            />
          </TabsContent>
        </Tabs>
      </div>
    </ChatLayout>
  );
}
