import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { ChatMessage } from "@/components/chat/ChatMessage";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, Sparkles } from "lucide-react";
import { ChatLayout } from "@/layouts/ChatLayout";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Send } from "lucide-react";
import { Card } from "@/components/ui/card";
import { useNavigate } from "react-router";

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

export default function ToolsHelper() {
  const navigate = useNavigate();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSuggestedQuestion = (question: string) => {
    setInput(question);
    textareaRef.current?.focus();
  };

  const handleSendMessage = async (content: string) => {
    if (!content.trim() || isLoading) return;

    const userMessage: Message = {
      id: 'user-' + Date.now(),
      role: "user",
      content: content.trim(),
      created_at: new Date().toISOString(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    try {
      const conversationHistory = [...messages, userMessage].map(m => ({
        role: m.role,
        content: m.content,
      }));

      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData?.session?.access_token;
      if (!accessToken) {
        throw new Error('You must be signed in to use the Tool Guide.');
      }

      const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/tools-guide-chat`;
      const resp = await fetch(CHAT_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          'Authorization': `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ messages: conversationHistory }),
      });

      if (!resp.ok) {
        if (resp.status === 429) {
          throw new Error('Rate limit exceeded. Please try again in a moment.');
        }
        if (resp.status === 402) {
          throw new Error('Insufficient credits. Please add credits to continue.');
        }
        throw new Error('Failed to get response');
      }

      if (!resp.body) {
        throw new Error('No response body');
      }

      // Add temporary assistant message
      const tempMessageId = 'assistant-' + Date.now();
      setMessages(prev => [...prev, {
        id: tempMessageId,
        role: 'assistant',
        content: '',
        created_at: new Date().toISOString()
      }]);

      // Stream the response
      let fullResponse = '';
      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let textBuffer = '';
      let streamDone = false;
      let updateCounter = 0;
      const UPDATE_BATCH_SIZE = 3;

      while (!streamDone) {
        const { done, value } = await reader.read();
        if (done) break;
        
        textBuffer += decoder.decode(value, { stream: true });

        let newlineIndex: number;
        while ((newlineIndex = textBuffer.indexOf('\n')) !== -1) {
          let line = textBuffer.slice(0, newlineIndex);
          textBuffer = textBuffer.slice(newlineIndex + 1);

          if (line.endsWith('\r')) line = line.slice(0, -1);
          if (line.startsWith(':') || line.trim() === '') continue;
          if (!line.startsWith('data: ')) continue;

          const jsonStr = line.slice(6).trim();
          if (jsonStr === '[DONE]') {
            streamDone = true;
            break;
          }

          try {
            const parsed = JSON.parse(jsonStr);
            const content = parsed.choices?.[0]?.delta?.content as string | undefined;
            if (content) {
              fullResponse += content;
              updateCounter++;
              
              if (updateCounter >= UPDATE_BATCH_SIZE) {
                updateCounter = 0;
                setMessages(prev => {
                  const lastIndex = prev.length - 1;
                  if (prev[lastIndex]?.id === tempMessageId) {
                    return [
                      ...prev.slice(0, lastIndex),
                      { ...prev[lastIndex], content: fullResponse }
                    ];
                  }
                  return prev;
                });
              }
            }
          } catch {
            textBuffer = line + '\n' + textBuffer;
            break;
          }
        }
      }
      
      // Final update
      setMessages(prev => {
        const lastIndex = prev.length - 1;
        if (prev[lastIndex]?.id === tempMessageId) {
          return [
            ...prev.slice(0, lastIndex),
            { ...prev[lastIndex], content: fullResponse }
          ];
        }
        return prev;
      });

    } catch (error) {
      console.error('Error sending message:', error);
      const { getFriendlyErrorMessage } = await import("@/utils/friendly-errors");
      toast.error(getFriendlyErrorMessage(error instanceof Error ? error.message : null, "Message"));
    } finally {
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

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
    }
  }, [input]);

  return (
    <ChatLayout
      sidebar={
        <div className="h-full flex flex-col">
          <div className="p-4 border-b border-border/40">
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-semibold">Tools Guide</h2>
            </div>
            <p className="text-sm text-muted-foreground">
              Ask me anything about Revven's 23 AI tools
            </p>
          </div>

          <ScrollArea className="flex-1 p-4">
            <div className="space-y-3">
              <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
                Quick Questions
              </div>
              {SUGGESTED_QUESTIONS.map((question, index) => (
                <Button
                  key={index}
                  variant="outline"
                  size="sm"
                  className="w-full justify-start text-left h-auto py-2 px-3 text-xs"
                  onClick={() => handleSuggestedQuestion(question)}
                >
                  {question}
                </Button>
              ))}

              <div className="pt-6 mt-6 border-t border-border/40">
                <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-3">
                  Quick Actions
                </div>
                <div className="space-y-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full justify-start"
                    onClick={() => navigate('/tools')}
                  >
                    View All Tools
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full justify-start"
                    onClick={() => navigate(`/chat/${crypto.randomUUID()}`)}
                  >
                    Go to Chat
                  </Button>
                </div>
              </div>
            </div>
          </ScrollArea>
        </div>
      }
    >
      <div className="flex flex-col h-full">
        <ScrollArea className="flex-1">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full px-6 py-12">
              <div className="text-center max-w-2xl">
                <div className="mb-6">
                  <Sparkles className="h-16 w-16 text-primary mx-auto mb-4" />
                </div>
                <h1 className="text-3xl font-bold mb-4 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                  Revven Tools Guide
                </h1>
                <p className="text-muted-foreground mb-8">
                  Your expert guide to mastering all 23 AI-powered tools. Ask me anything about how to use them, which ones are right for your needs, or how to create powerful workflows.
                </p>
                
                <Card className="p-6 text-left bg-muted/20 border-border/40">
                  <h3 className="font-semibold mb-3 text-sm">Try asking:</h3>
                  <div className="space-y-2">
                    {SUGGESTED_QUESTIONS.slice(0, 3).map((question, index) => (
                      <button
                        key={index}
                        onClick={() => handleSuggestedQuestion(question)}
                        className="block w-full text-left text-sm text-muted-foreground hover:text-foreground transition-colors py-1.5 px-3 rounded hover:bg-background/50"
                      >
                        • {question}
                      </button>
                    ))}
                  </div>
                </Card>
              </div>
            </div>
          ) : (
            <div>
              {messages.map((message) => (
                <ChatMessage
                  key={message.id}
                  role={message.role}
                  content={message.content}
                  timestamp={message.created_at}
                />
              ))}
              {isLoading && (
                <div className="flex gap-4 px-6 py-10 border-b border-border/40 bg-muted/20">
                  <div className="h-9 w-9 flex-shrink-0 mt-1 rounded-full bg-muted flex items-center justify-center">
                    R
                  </div>
                  <div className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    <span className="text-sm text-muted-foreground">Thinking...</span>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </ScrollArea>

        <div className="border-t bg-background p-4">
          <form onSubmit={handleSubmit} className="max-w-4xl mx-auto">
            <div className="relative flex gap-2 items-end">
              <div className="flex-1 relative">
                <Textarea
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask about any tool or feature..."
                  disabled={isLoading}
                  className="min-h-[60px] max-h-[120px] pr-12 resize-none"
                  rows={1}
                />
                
                <Button
                  type="submit"
                  size="icon"
                  disabled={!input.trim() || isLoading}
                  className="absolute right-2 bottom-2 h-8 w-8"
                >
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </ChatLayout>
  );
}
