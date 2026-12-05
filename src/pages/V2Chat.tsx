import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate, useParams, useLocation } from "react-router";
import V2Layout from "@/components/v2/V2Layout";
import { V2ChatMessage } from "@/components/v2/chat/V2ChatMessage";
import { V2ChatInput } from "@/components/v2/chat/V2ChatInput";
import { V2ChatSidebar } from "@/components/v2/chat/V2ChatSidebar";
import { V2EmptyState } from "@/components/v2/chat/V2EmptyState";
import { V2VoiceInterface } from "@/components/v2/chat/V2VoiceInterface";
import { V2ChatLayout } from "@/components/v2/chat/V2ChatLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ArrowUpCircle, Loader2, MessageSquare, Phone, XCircle, RefreshCw, SplitSquareHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MAX_AUTO_RETRIES } from "@/types/chat";
import { useChatMessages } from "@/hooks/useChatMessages";
import { useChatContext } from "@/hooks/useChatContext";
import { useChatStream } from "@/hooks/useChatStream";
import { supabase } from "@/integrations/supabase/client";

/**
 * v2 restyle of src/pages/Chat.tsx.
 * Behavior parity: reuses the v1 logic hooks (useChatMessages, useChatContext,
 * useChatStream) verbatim so streaming/job/memory behavior is identical. Only
 * the UI shell + presentational components are rebuilt with v2 tokens, and all
 * internal navigation targets /v2/chat/... instead of /chat/...
 *
 * Note: the reused hooks emit sonner toasts internally. The "v2Toast only"
 * rule applies to new v2 UI code, not the reused shared logic hooks — forking
 * the ~1500-line useChatStream would risk parity.
 */
const DEPRECATED_MODEL_MAP: Record<string, string> = {
  "gpt-5.2": "gpt-5.5",
  "gpt-5": "gpt-5.5",
  "gpt-5-mini": "gpt-5.5",
  "gpt-5.4": "gpt-5.5",
  "claude-sonnet-4.5": "claude-opus-4-8",
  "claude-opus-4-6": "claude-opus-4-8",
  "claude-opus-4-6-thinking": "claude-opus-4-8-thinking",
  "claude-opus-4-6-thinking-search": "claude-opus-4-8-thinking-search",
  "claude-opus-4-7": "claude-opus-4-8",
  "claude-opus-4-7-thinking": "claude-opus-4-8-thinking",
  "claude-opus-4-7-thinking-search": "claude-opus-4-8-thinking-search",
  "gemini-3-flash-preview": "google/gemini-3.5-flash",
  "grok-4.20-0309-reasoning": "grok-4.3",
};

const normalizeSelectedModel = (model: string | null) => {
  const m = model || "gpt-5.5";
  return DEPRECATED_MODEL_MAP[m] || m;
};

function V2ChatInner() {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const isValidUUID = (id: string) =>
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

  useEffect(() => {
    if (!conversationId || !isValidUUID(conversationId)) {
      const newId = crypto.randomUUID();
      navigate(`/v2/chat/${newId}`, { replace: true });
    }
  }, [conversationId, navigate]);

  const [initialPrompt, setInitialPrompt] = useState<string | null>(null);
  const [selectedModel, setSelectedModel] = useState(() => {
    try {
      localStorage.removeItem("revven-selected-model");
    } catch (err) {
      console.warn("Failed to clear stored model selection:", err);
    }
    return "gpt-5.5";
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectedKbId, setSelectedKbId] = useState<string | null>(null);
  const [mode, setMode] = useState<"text" | "voice">("text");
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
          .from("conversations")
          .select("model, kb_id")
          .eq("id", conversationId)
          .maybeSingle();
        if (data?.model) {
          setSelectedModel(data.model);
          setSelectedKbId(data.kb_id || null);
          return;
        }

        const { data: jobData } = await supabase
          .from("chat_jobs")
          .select("model")
          .eq("conversation_id", conversationId)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (jobData?.model) {
          setSelectedModel(jobData.model);
          supabase.from("conversations").update({ model: jobData.model }).eq("id", conversationId).then(() => {});
          return;
        }

        setSelectedModel("gpt-5.5");
      } catch (err) {
        console.warn("Failed to resolve model for conversation:", err);
      }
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
        const { data } = await supabase.from("conversations").select("id").eq("id", conversationId).maybeSingle();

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

    return () => {
      cancelled = true;
    };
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
      const hasAssistantContent = lastMsg?.role === "assistant" && lastMsg?.content;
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

    viewport.addEventListener("scroll", handleScroll, { passive: true });
    return () => viewport.removeEventListener("scroll", handleScroll);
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

  useEffect(() => {
    const handleKeyScroll = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      const isTyping =
        tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable;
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

    const viewport =
      (sentinel.closest("[data-radix-scroll-area-viewport]") as HTMLElement | null) ||
      scrollAreaViewportRef.current;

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
      { root: viewport, threshold: 0.1 },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMoreMessages, isLoadingMore, loadOlderMessages]);

  // Auto-send handoff from the v2 home page: the message is sent immediately
  // instead of just prefilling the input. Ref + tick guard against StrictMode
  // double-invocation; the tick re-render lets handleSendMessage close over a
  // model set in the same batch.
  const pendingAutoSendRef = useRef<null | {
    message: string;
    attachments?: Array<{ name: string; text: string; path: string }>;
    images?: Array<{ name: string; base64: string; url: string; path: string }>;
  }>(null);
  const [autoSendTick, setAutoSendTick] = useState(0);

  useEffect(() => {
    const hasPayload =
      location.state?.initialPrompt ||
      location.state?.attachments?.length ||
      location.state?.images?.length;
    if (!hasPayload) return;
    if (location.state.autoSend) {
      pendingAutoSendRef.current = {
        message: location.state.initialPrompt || "",
        attachments: location.state.attachments,
        images: location.state.images,
      };
      if (location.state.model) setSelectedModel(location.state.model);
      setAutoSendTick((t) => t + 1);
    } else {
      setInitialPrompt(location.state.initialPrompt);
    }
    window.history.replaceState({}, document.title);
  }, [location.state]);

  useEffect(() => {
    if (!autoSendTick || !pendingAutoSendRef.current) return;
    if (!conversationId || !isValidUUID(conversationId)) return;
    // Wait for the initial conversation-load cycle to settle so it can't
    // clobber the optimistic message with setMessages([]).
    if (isLoadingChat) return;
    const pending = pendingAutoSendRef.current;
    pendingAutoSendRef.current = null;
    handleSendMessage(pending.message, pending.attachments, pending.images);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoSendTick, conversationId, isLoadingChat]);

  useEffect(() => {
    if (selectedKbId) {
      processPendingDocuments(selectedKbId);
    }
  }, [selectedKbId, processPendingDocuments]);

  const handleNewChat = () => {
    const newId = crypto.randomUUID();
    navigate(`/v2/chat/${newId}`);
    setSidebarOpen(false);
  };

  const handleSelectConversation = (id: string) => {
    navigate(`/v2/chat/${id}`);
    setSidebarOpen(false);
  };

  const handleStartContinuation = () => {
    const activeTitle = conversations.find((c) => c.id === conversationId)?.title || "Long conversation";
    const recentContext = messages
      .slice(-8)
      .map((msg) => `${msg.role === "user" ? "User" : "Revven"}: ${msg.content.slice(0, 700)}`)
      .join("\n\n");
    const prompt = `Continue my previous chat titled "${activeTitle}". The original thread became very long, so use this recent context and help me continue cleanly.\n\nRecent context:\n${recentContext}`;
    navigate(`/v2/chat/${crypto.randomUUID()}`, { state: { initialPrompt: prompt } });
  };

  return (
    <V2ChatLayout
      sidebar={
        <V2ChatSidebar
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
          onModelChange={(m: string) => {
            setSelectedModel(m);
          }}
        />
      }
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <Tabs value={mode} onValueChange={(v) => setMode(v as "text" | "voice")} className="flex min-h-0 flex-1 flex-col">
          <TabsContent value="text" className="m-0 flex min-h-0 flex-1 flex-col data-[state=inactive]:hidden">
            <div className="flex-1 overflow-hidden">
              {isLoading || isLoadingChat ? (
                <div className="flex h-full items-center justify-center">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              ) : messages.length === 0 ? (
                <div className="h-full">
                  <V2EmptyState onSuggestionClick={handleSendMessage} />
                </div>
              ) : (
                <ScrollArea
                  className="h-full"
                  ref={(node: any) => {
                    if (node) {
                      const vp = node.querySelector?.("[data-radix-scroll-area-viewport]") as HTMLElement | null;
                      if (vp) scrollAreaViewportRef.current = vp;
                    }
                  }}
                >
                  <div className="mx-auto w-full max-w-4xl px-4 py-4" role="log" aria-live="polite" aria-label="Conversation messages">
                    {hasMoreMessages && (
                      <div ref={topSentinelRef} className="py-3">
                        {isLoadingMore ? (
                          <div className="flex justify-center">
                            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                          </div>
                        ) : (
                          <Button
                            variant="outline"
                            onClick={() => loadOlderMessages()}
                            className="mx-auto flex h-auto max-w-md items-center justify-center gap-2 rounded-lg border-border bg-muted/60 px-4 py-3 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-muted"
                            data-testid="button-load-earlier"
                          >
                            <ArrowUpCircle className="h-4 w-4" />
                            Load earlier messages from this long chat
                          </Button>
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
                          <Button variant="outline" size="sm" onClick={handleStartContinuation} className="shrink-0 gap-2">
                            <SplitSquareHorizontal className="h-4 w-4" />
                            Continue in new chat
                          </Button>
                        </div>
                      </div>
                    )}
                    {messages.map((message, index) => {
                      const isLastAssistant =
                        isThinking && index === messages.length - 1 && message.role === "assistant";
                      return (
                        <V2ChatMessage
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
                          streamingMeta={
                            isLastAssistant
                              ? {
                                  elapsedSeconds,
                                  isAutoRetrying,
                                  retryCount,
                                  maxRetries: MAX_AUTO_RETRIES,
                                }
                              : undefined
                          }
                        />
                      );
                    })}

                    {showThinkingIndicator &&
                      (() => {
                        const lastMsg = messages[messages.length - 1];
                        const hasNoContent = !lastMsg || lastMsg.role !== "assistant" || !lastMsg.content;
                        if (!hasNoContent) return null;

                        return (
                          <div className="flex items-start gap-3 px-3 py-3 sm:px-6 sm:py-4">
                            <div className="hidden h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-muted sm:flex">
                              <span className="text-sm font-medium text-muted-foreground">R</span>
                            </div>
                            <div className="flex flex-col gap-1.5 pt-1.5">
                              <div className="flex items-center gap-3">
                                <div className="flex items-center gap-1.5">
                                  <span className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground/40" style={{ animationDelay: "0ms" }} />
                                  <span className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground/40" style={{ animationDelay: "150ms" }} />
                                  <span className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground/40" style={{ animationDelay: "300ms" }} />
                                </div>
                                <span className="text-sm text-muted-foreground">
                                  {isAutoRetrying
                                    ? `Reconnecting... (retry ${retryCount}/${MAX_AUTO_RETRIES})`
                                    : "Revven is thinking..."}
                                </span>
                              </div>
                              {isAutoRetrying && (
                                <span className="flex items-center gap-1 text-xs text-primary">
                                  <RefreshCw className="h-3 w-3 animate-spin" />
                                  Connection issue detected. Auto-retrying...
                                </span>
                              )}
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={handleCancelGeneration}
                                className="h-7 w-fit gap-1 px-2 text-xs text-muted-foreground hover:text-destructive"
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
                      <div className="mx-4 flex gap-4 rounded-lg border border-destructive/20 bg-destructive/10 px-4 py-4">
                        <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="text-sm">
                            <p className="font-medium text-destructive">{failedMessage.reason || "Message failed to send"}</p>
                            {failedMessage.action && <p className="mt-1 text-muted-foreground">{failedMessage.action}</p>}
                          </div>
                          <div className="flex gap-2">
                            <Button variant="outline" size="sm" onClick={handleStartContinuation} className="h-8 gap-2 px-3 text-sm">
                              <SplitSquareHorizontal className="h-3.5 w-3.5" />
                              New continuation
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={handleRetry}
                              className="h-8 gap-2 border-destructive/30 px-3 text-sm hover:bg-destructive/10"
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

            <V2ChatInput
              onSend={handleSendMessage}
              disabled={isThinking || isLoadingChat}
              placeholder={conversationId ? "Message Revven..." : "Start a new conversation..."}
              initialValue={initialPrompt}
              onInitialValueUsed={() => setInitialPrompt(null)}
              selectedModel={selectedModel}
              onModelChange={(m: string) => {
                setSelectedModel(m);
              }}
              selectedKbId={selectedKbId}
              onKbSelect={(kbId: string | null) => {
                setSelectedKbId(kbId);
                if (conversationId && isValidUUID(conversationId)) {
                  supabase.from("conversations").update({ kb_id: kbId }).eq("id", conversationId).then(() => {});
                }
              }}
              onCopyChat={copyConversation}
              hasMessages={messages.length > 0}
              tabsElement={
                <TabsList>
                  <TabsTrigger value="text" className="h-8 gap-1.5 rounded-md px-2.5 text-xs" data-testid="tab-text">
                    <MessageSquare className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Text</span>
                  </TabsTrigger>
                  <TabsTrigger value="voice" className="h-8 gap-1.5 rounded-md px-2.5 text-xs" data-testid="tab-voice">
                    <Phone className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Voice</span>
                  </TabsTrigger>
                </TabsList>
              }
            />
          </TabsContent>

          <TabsContent value="voice" className="m-0 min-h-0 flex-1 data-[state=inactive]:hidden">
            <V2VoiceInterface
              conversationId={conversationId}
              existingMessages={messages}
              selectedKbId={selectedKbId}
              onSaveMessage={(role, content) => saveVoiceMessage(role, content, conversationId)}
              onPrepareContext={() => prepareVoiceContext(selectedKbId, messages)}
              onBackToTextChat={() => setMode("text")}
            />
          </TabsContent>
        </Tabs>
      </div>
    </V2ChatLayout>
  );
}

export default function V2Chat() {
  return (
    <V2Layout>
      <V2ChatInner />
    </V2Layout>
  );
}
