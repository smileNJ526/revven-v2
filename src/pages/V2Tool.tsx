import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import ReactMarkdown from "react-markdown";
import { History, Plus, Send, Wrench } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useUserProfile } from "@/hooks/useUserProfile";
import { useToolConversations } from "@/hooks/useToolConversations";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { cn } from "@/lib/utils";
import V2Layout, { useV2Shell } from "@/components/v2/V2Layout";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2TierGate } from "@/components/v2/tier-lock/V2TierLock";
import {
  V2EmptyState,
  V2ErrorState,
  V2LoadingState,
  V2SkeletonList,
} from "@/components/v2/states/V2States";

type Message = { role: "user" | "assistant"; content: string };

/**
 * v2 generic tool template — shared page for all database-driven tools.
 * Reuses the exact v1 data logic (tools table, tool-chat edge function,
 * useToolConversations persistence); only the UI is new.
 */
export default function V2Tool() {
  return (
    <V2Layout>
      <V2ToolContent />
    </V2Layout>
  );
}

function V2ToolContent() {
  const { id } = useParams();
  const { data: profile } = useUserProfile();

  const {
    data: tool,
    isLoading: toolLoading,
    isError: toolError,
    refetch: refetchTool,
  } = useQuery({
    queryKey: ["v2-tool", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tools")
        .select("*")
        .eq("id", id)
        .eq("is_active", true)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });

  if (toolLoading) {
    return <V2LoadingState message="Loading tool…" className="min-h-[60vh]" />;
  }
  if (toolError || !tool) {
    return (
      <V2ErrorState
        title="Tool not found"
        description="This tool doesn't exist or isn't active."
        onRetry={() => refetchTool()}
        className="min-h-[60vh]"
      />
    );
  }

  return (
    <V2TierGate
      profile={profile}
      requiredTier="elite"
      adminOverride
      featureName={tool.title}
      description="Tools are available for Elite and Beast members."
    >
      <ToolChat
        toolId={id!}
        toolTitle={tool.title}
        toolDescription={tool.description}
        systemPrompt={tool.system_prompt}
      />
    </V2TierGate>
  );
}

function ToolChat({
  toolId,
  toolTitle,
  toolDescription,
  systemPrompt,
}: {
  toolId: string;
  toolTitle: string;
  toolDescription?: string | null;
  systemPrompt: string;
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const { isDark, scale } = useV2Shell();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const conversationIdRef = useRef<string | null>(null);
  const titleGeneratedRef = useRef<Set<string>>(new Set());

  const {
    conversations,
    conversationsLoading,
    messages: dbMessages,
    activeConversationId,
    createConversation,
    saveMessage,
    generateTitle,
    deleteConversation,
    selectConversation,
  } = useToolConversations(toolId);

  useEffect(() => {
    conversationIdRef.current = activeConversationId;
  }, [activeConversationId]);

  useEffect(() => {
    if (!activeConversationId) {
      setMessages([]);
      return;
    }
    setMessages(
      dbMessages.map((m) => ({ role: m.role as Message["role"], content: m.content })),
    );
  }, [activeConversationId, dbMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const handleSend = useCallback(async () => {
    const content = input.trim();
    if (!content || isLoading) return;

    const userMessage: Message = { role: "user", content };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    let convId = conversationIdRef.current;
    if (!convId) {
      convId = await createConversation();
      if (!convId) {
        v2Toast.error({ title: "Failed to create session" });
        setIsLoading(false);
        return;
      }
      conversationIdRef.current = convId;
    }

    await saveMessage(convId, "user", content);

    try {
      // Same context-trimming rules as v1 to stay within server-side limits.
      const MAX_HIST_CHARS = 9500;
      const trimmedHistory = [...messages, userMessage]
        .filter((m) => m.content && m.content.trim().length > 0)
        .slice(-40)
        .map((m) =>
          m.content.length > MAX_HIST_CHARS
            ? { ...m, content: "[earlier message truncated]\n…" + m.content.slice(-MAX_HIST_CHARS) }
            : m,
        );

      const { data, error } = await supabase.functions.invoke("tool-chat", {
        body: { messages: trimmedHistory, systemPrompt },
      });
      if (error) throw error;
      if (data.error) {
        v2Toast.error({ title: "Error", description: data.error });
        return;
      }

      const assistantContent = (data.content ?? "").trim();
      if (!assistantContent) {
        v2Toast.error({ title: "Empty response", description: "Please try again." });
        return;
      }

      setMessages((prev) => [...prev, { role: "assistant", content: assistantContent }]);
      await saveMessage(convId!, "assistant", assistantContent);

      if (convId && !titleGeneratedRef.current.has(convId)) {
        titleGeneratedRef.current.add(convId);
        generateTitle(convId, content, assistantContent);
      }
    } catch (error) {
      console.error("Tool chat error:", error);
      const { extractFriendlyError } = await import("@/utils/friendly-errors");
      const msg = await extractFriendlyError(error, toolTitle);
      v2Toast.error({ title: "Something went wrong", description: msg });
    } finally {
      setIsLoading(false);
    }
  }, [input, isLoading, messages, systemPrompt, toolTitle, createConversation, saveMessage, generateTitle]);

  const handleNewSession = useCallback(() => {
    selectConversation(null);
    conversationIdRef.current = null;
    setMessages([]);
    titleGeneratedRef.current = new Set();
    setHistoryOpen(false);
  }, [selectConversation]);

  const handleSelectConversation = useCallback(
    (convId: string) => {
      // Existing conversations already have (or are getting) a title —
      // never regenerate/overwrite it.
      titleGeneratedRef.current.add(convId);
      selectConversation(convId);
      conversationIdRef.current = convId;
      setHistoryOpen(false);
    },
    [selectConversation],
  );

  const handleDeleteConversation = useCallback(
    (convId: string) => {
      deleteConversation(convId);
      if (convId === conversationIdRef.current) {
        conversationIdRef.current = null;
        setMessages([]);
      }
    },
    [deleteConversation],
  );

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pb-6 sm:px-6">
      {/* Breadcrumb trail */}
      <Breadcrumb className="pt-4">
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link to="/v2/tools">Tools</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage className="max-w-[16rem] truncate">
              {toolTitle}
            </BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Tool header */}
      <div className="flex items-center justify-between gap-3 border-b border-border py-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Wrench className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-semibold tracking-tight">{toolTitle}</h1>
            {toolDescription && (
              <p className="truncate text-xs text-muted-foreground">{toolDescription}</p>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <Button variant="outline" size="sm" className="gap-1.5" onClick={handleNewSession}>
            <Plus className="h-4 w-4" aria-hidden />
            <span className="hidden sm:inline">New session</span>
          </Button>
          <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="sm" className="gap-1.5">
                <History className="h-4 w-4" aria-hidden />
                <span className="hidden sm:inline">History</span>
              </Button>
            </SheetTrigger>
            <SheetContent
              side="right"
              className={cn(
                "v2-theme w-80 bg-background text-foreground",
                isDark && "dark",
              )}
              style={{ zoom: scale }}
            >
              <SheetHeader>
                <SheetTitle>Past sessions</SheetTitle>
              </SheetHeader>
              <div className="mt-4">
                {conversationsLoading ? (
                  <V2SkeletonList rows={5} />
                ) : conversations.length === 0 ? (
                  <V2EmptyState
                    title="No sessions yet"
                    description="Your past sessions will show up here."
                    className="py-10"
                  />
                ) : (
                  <ScrollArea className="h-[calc(100vh-8rem)]">
                    <div className="space-y-1 pr-3">
                      {conversations.map((c) => (
                        <div key={c.id} className="group flex items-center gap-1">
                          <Button
                            variant={c.id === activeConversationId ? "secondary" : "ghost"}
                            className="h-auto min-w-0 flex-1 justify-start px-2 py-2 text-left"
                            onClick={() => handleSelectConversation(c.id)}
                          >
                            <span className="truncate text-sm">{c.title || "Untitled session"}</span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-xs text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100"
                            onClick={() => handleDeleteConversation(c.id)}
                          >
                            Delete
                          </Button>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-4 overflow-y-auto py-6">
        {messages.length === 0 && !isLoading ? (
          <V2EmptyState
            icon={Wrench}
            title={`Start with ${toolTitle}`}
            description={toolDescription || "Describe what you need and the tool will get to work."}
            className="border-none py-20"
          />
        ) : (
          messages.map((m, i) => (
            <div
              key={i}
              className={cn("flex gap-3", m.role === "user" ? "justify-end" : "justify-start")}
            >
              {m.role === "assistant" && (
                <Avatar className="h-8 w-8 shrink-0">
                  <AvatarFallback className="bg-primary/10 text-primary">
                    <Wrench className="h-4 w-4" aria-hidden />
                  </AvatarFallback>
                </Avatar>
              )}
              <div
                className={cn(
                  "max-w-[85%] rounded-lg px-4 py-3 text-sm",
                  m.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-foreground",
                )}
              >
                {m.role === "assistant" ? (
                  <div className="prose prose-sm max-w-none text-foreground [&_a]:text-primary [&_code]:rounded [&_code]:bg-background/60 [&_code]:px-1 [&_h1]:text-base [&_h2]:text-sm [&_h3]:text-sm [&_li]:my-0.5 [&_ol]:my-2 [&_p]:my-2 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0 [&_strong]:font-semibold [&_ul]:my-2">
                    <ReactMarkdown>{m.content}</ReactMarkdown>
                  </div>
                ) : (
                  <p className="whitespace-pre-wrap">{m.content}</p>
                )}
              </div>
            </div>
          ))
        )}
        {isLoading && (
          <div className="flex gap-3">
            <Avatar className="h-8 w-8 shrink-0">
              <AvatarFallback className="bg-primary/10 text-primary">
                <Wrench className="h-4 w-4" aria-hidden />
              </AvatarFallback>
            </Avatar>
            <div className="flex items-center gap-1.5 rounded-lg bg-muted px-4 py-3" role="status" aria-label="Thinking">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:0ms]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:150ms]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:300ms]" />
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="overflow-hidden rounded-lg border border-border bg-card shadow-sm"
      >
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
          placeholder="Type your message…"
          rows={1}
          className="max-h-[120px] min-h-[60px] resize-none border-0 bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0"
        />
        <div className="flex items-center justify-end border-t border-border bg-card px-3 py-2">
          <Button type="submit" size="icon" disabled={!input.trim() || isLoading} className="h-9 w-9" aria-label="Send">
            <Send className="h-4 w-4" aria-hidden />
          </Button>
        </div>
      </form>
    </main>
  );
}
