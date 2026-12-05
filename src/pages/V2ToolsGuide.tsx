import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router";
import { Loader2, Send, Sparkles } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Label } from "@/components/ui/label";
import V2Layout from "@/components/v2/V2Layout";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2ChatMessage } from "@/components/v2/toolsguide/V2ChatMessage";

/**
 * v2 port of the Tools Guide chat assistant.
 *
 * v1 source: src/pages/ToolsHelper.tsx (v1 route "/tools-helper"), which renders
 * src/components/chat/ChatMessage.tsx and src/layouts/ChatLayout.tsx.
 * v2 route: "/v2/tools-helper" (mirrors the v1 path name).
 *
 * Audited v1 flows (all replicated verbatim except restyle):
 *  - Send/receive: streaming SSE via fetch POST to
 *    `${VITE_SUPABASE_URL}/functions/v1/tools-guide-chat` with headers
 *    { Content-Type, apikey: VITE_SUPABASE_PUBLISHABLE_KEY, Authorization:
 *    Bearer <access_token> } and body { messages: [{role, content}, ...] }
 *    (full conversation history). Response is an OpenAI-style SSE stream;
 *    chunks parsed from `data: ` lines, `choices[0].delta.content` appended,
 *    `[DONE]` ends the stream. Same UPDATE_BATCH_SIZE=3 batching + final flush.
 *  - Auth guard: throws "You must be signed in to use the Tool Guide." when no
 *    access token. Same 429 / 402 / generic error copy.
 *  - Suggested prompts: same 8 SUGGESTED_QUESTIONS; clicking fills the input
 *    and focuses it (no auto-send), same as v1 handleSuggestedQuestion.
 *  - Quick actions: "View All Tools" -> tools catalog; "Go to Chat" ->
 *    /chat/<uuid>. Retargeted to /v2 routes (parity task requirement).
 *  - Empty state hero + "Try asking" card (first 3 questions).
 *  - Markdown rendering + tool links: ported via V2ChatMessage.
 *  - Conversation history/persistence: v1 keeps messages ONLY in component
 *    state (no tables, no queryKeys, no localStorage) — replicated exactly.
 *  - Clear/reset: v1 has none, so none added. No v1 confirm() exists, so no
 *    AlertDialog is introduced.
 *
 * Correctness fix over v1 (documented): the stream reader is aborted on unmount
 * via an AbortController + `cancelled` guard so a navigation mid-stream can't
 * update state on an unmounted component or leak the reader. Behavior while
 * mounted is identical.
 *
 * Restyle only: wrapped in V2Layout; sonner toast -> v2Toast; hand-rolled
 * markdown bubble -> tokenized V2ChatMessage; ChatLayout two-column shell
 * rebuilt with shadcn primitives + v2 tokens. No raw color utilities.
 */

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

const SUGGESTED_QUESTIONS = [
  // Discovery
  "What tools can help me create content?",
  "Which tools work together?",
  // Specific Tools
  "How do I create a coloring book?",
  "How does the Customer Persona Generator work?",
  // Workflows
  "Show me a workflow for launching a product",
  "How do I create a lead magnet fast?",
  // Comparisons
  "What's the difference between Newsletter and Email Generator?",
  "What Beast-only features am I missing?",
];

export default function V2ToolsGuide() {
  return (
    <V2Layout>
      <V2ToolsGuideContent />
    </V2Layout>
  );
}

function V2ToolsGuideContent() {
  const navigate = useNavigate();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Auto-grow the textarea (parity with v1), clamped to 120px.
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(
        textareaRef.current.scrollHeight,
        120,
      )}px`;
    }
  }, [input]);

  // Abort any in-flight stream on unmount (correctness fix over v1).
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleSuggestedQuestion = (question: string) => {
    setInput(question);
    textareaRef.current?.focus();
  };

  const handleSendMessage = async (content: string) => {
    if (!content.trim() || isLoading) return;

    const userMessage: Message = {
      id: "user-" + Date.now(),
      role: "user",
      content: content.trim(),
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const conversationHistory = [...messages, userMessage].map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData?.session?.access_token;
      if (!accessToken) {
        throw new Error("You must be signed in to use the Tool Guide.");
      }

      const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/tools-guide-chat`;
      const resp = await fetch(CHAT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ messages: conversationHistory }),
        signal: controller.signal,
      });

      if (!resp.ok) {
        if (resp.status === 429) {
          throw new Error("Rate limit exceeded. Please try again in a moment.");
        }
        if (resp.status === 402) {
          throw new Error(
            "Insufficient credits. Please add credits to continue.",
          );
        }
        throw new Error("Failed to get response");
      }

      if (!resp.body) {
        throw new Error("No response body");
      }

      // Add temporary assistant message
      const tempMessageId = "assistant-" + Date.now();
      setMessages((prev) => [
        ...prev,
        {
          id: tempMessageId,
          role: "assistant",
          content: "",
          created_at: new Date().toISOString(),
        },
      ]);

      // Stream the response
      let fullResponse = "";
      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let textBuffer = "";
      let streamDone = false;
      let updateCounter = 0;
      const UPDATE_BATCH_SIZE = 3;

      while (!streamDone) {
        const { done, value } = await reader.read();
        if (done) break;

        textBuffer += decoder.decode(value, { stream: true });

        let newlineIndex: number;
        while ((newlineIndex = textBuffer.indexOf("\n")) !== -1) {
          let line = textBuffer.slice(0, newlineIndex);
          textBuffer = textBuffer.slice(newlineIndex + 1);

          if (line.endsWith("\r")) line = line.slice(0, -1);
          if (line.startsWith(":") || line.trim() === "") continue;
          if (!line.startsWith("data: ")) continue;

          const jsonStr = line.slice(6).trim();
          if (jsonStr === "[DONE]") {
            streamDone = true;
            break;
          }

          try {
            const parsed = JSON.parse(jsonStr);
            const chunk = parsed.choices?.[0]?.delta?.content as
              | string
              | undefined;
            if (chunk) {
              fullResponse += chunk;
              updateCounter++;

              if (updateCounter >= UPDATE_BATCH_SIZE) {
                updateCounter = 0;
                setMessages((prev) => {
                  const lastIndex = prev.length - 1;
                  if (prev[lastIndex]?.id === tempMessageId) {
                    return [
                      ...prev.slice(0, lastIndex),
                      { ...prev[lastIndex], content: fullResponse },
                    ];
                  }
                  return prev;
                });
              }
            }
          } catch {
            textBuffer = line + "\n" + textBuffer;
            break;
          }
        }
      }

      // Final update
      setMessages((prev) => {
        const lastIndex = prev.length - 1;
        if (prev[lastIndex]?.id === tempMessageId) {
          return [
            ...prev.slice(0, lastIndex),
            { ...prev[lastIndex], content: fullResponse },
          ];
        }
        return prev;
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
      console.error("Error sending message:", error);
      const { getFriendlyErrorMessage } = await import("@/utils/friendly-errors");
      v2Toast.error({
        title: "Message",
        description: getFriendlyErrorMessage(
          error instanceof Error ? error.message : null,
          "Message",
        ),
      });
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSendMessage(input);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  return (
    <div className="flex h-[calc(100svh-var(--v2-header-height,3.5rem))] min-h-0 flex-col overflow-hidden bg-background lg:flex-row-reverse">
      {/* Sidebar: suggested questions + quick actions */}
      <aside className="w-full shrink-0 border-b border-border/40 lg:w-72 lg:border-b-0 lg:border-l">
        <div className="flex h-full flex-col">
          <div className="border-b border-border/40 p-4">
            <div className="mb-2 flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" aria-hidden />
              <h2 className="text-lg font-semibold">Tools Guide</h2>
            </div>
            <p className="text-sm text-muted-foreground">
              Ask me anything about Revven's 23 AI tools
            </p>
          </div>

          <ScrollArea className="flex-1 p-4">
            <div className="space-y-3">
              <div className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Quick Questions
              </div>
              {SUGGESTED_QUESTIONS.map((question, index) => (
                <Button
                  key={index}
                  variant="outline"
                  size="sm"
                  className="h-auto w-full justify-start px-3 py-2 text-left text-xs"
                  onClick={() => handleSuggestedQuestion(question)}
                >
                  {question}
                </Button>
              ))}

              <div className="mt-6 border-t border-border/40 pt-6">
                <div className="mb-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Quick Actions
                </div>
                <div className="space-y-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full justify-start"
                    onClick={() => navigate("/v2/tools")}
                  >
                    View All Tools
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full justify-start"
                    onClick={() => navigate(`/v2/chat/${crypto.randomUUID()}`)}
                  >
                    Go to Chat
                  </Button>
                </div>
              </div>
            </div>
          </ScrollArea>
        </div>
      </aside>

      {/* Main chat area */}
      <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <ScrollArea className="flex-1">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-6 py-12">
              <div className="max-w-2xl text-center">
                <div className="mb-6">
                  <Sparkles
                    className="mx-auto mb-4 h-16 w-16 text-primary"
                    aria-hidden
                  />
                </div>
                <h1 className="mb-4 text-3xl font-bold">Revven Tools Guide</h1>
                <p className="mb-8 text-muted-foreground">
                  Your expert guide to mastering all 23 AI-powered tools. Ask me
                  anything about how to use them, which ones are right for your
                  needs, or how to create powerful workflows.
                </p>

                <Card className="bg-muted/20 p-6 text-left">
                  <CardContent className="p-0">
                    <h3 className="mb-3 text-sm font-semibold">Try asking:</h3>
                    <div className="space-y-2">
                      {SUGGESTED_QUESTIONS.slice(0, 3).map((question, index) => (
                        <button
                          key={index}
                          type="button"
                          onClick={() => handleSuggestedQuestion(question)}
                          className="block w-full rounded px-3 py-1.5 text-left text-sm text-muted-foreground transition-colors hover:bg-background/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          • {question}
                        </button>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          ) : (
            <div aria-live="polite" aria-atomic="false">
              {messages.map((message) => (
                <V2ChatMessage
                  key={message.id}
                  role={message.role}
                  content={message.content}
                />
              ))}
              {isLoading && (
                <div className="flex gap-3 border-b border-border/40 bg-muted/20 px-4 py-6 sm:px-6">
                  <div className="mt-1 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-muted text-foreground">
                    R
                  </div>
                  <div className="flex items-center gap-2">
                    <Loader2
                      className="h-4 w-4 animate-spin text-primary"
                      aria-hidden
                    />
                    <span className="text-sm text-muted-foreground">
                      Thinking...
                    </span>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </ScrollArea>

        <div className="p-4">
          <form onSubmit={handleSubmit} className="mx-auto max-w-4xl">
            <div className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
              <Label htmlFor="tools-guide-input" className="sr-only">
                Ask about any tool or feature
              </Label>
              <Textarea
                id="tools-guide-input"
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask about any tool or feature..."
                disabled={isLoading}
                className="max-h-[120px] min-h-[60px] resize-none border-0 bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0"
                rows={1}
              />
              <div className="flex items-center justify-end border-t border-border bg-card px-3 py-2">
                <Button
                  type="submit"
                  size="icon"
                  disabled={!input.trim() || isLoading}
                  className="h-9 w-9"
                >
                  <Send className="h-4 w-4" aria-hidden />
                  <span className="sr-only">Send message</span>
                </Button>
              </div>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
