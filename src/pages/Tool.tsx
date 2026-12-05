import { useState, useEffect, useRef, useCallback } from "react";
import { useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useUserProfile } from "@/hooks/useUserProfile";
import { useToolConversations } from "@/hooks/useToolConversations";
import { useAuth } from "@/contexts/AuthContext";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Send, MessageSquare, Mic, History, Download, FileText } from "lucide-react";
import { mobileDownload } from "@/lib/mobile-download";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import ReactMarkdown from "react-markdown";
import { ToolVoiceInterface } from "@/components/tool/ToolVoiceInterface";
import { ToolConversationList } from "@/components/tool/ToolConversationList";
import { jsPDF } from "jspdf";

type Message = {
  role: "user" | "assistant";
  content: string;
};

type ExportFormat = "txt" | "md" | "pdf" | "json";

export default function Tool() {
  const { id } = useParams();
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [mode, setMode] = useState<'text' | 'voice'>('text');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState<ExportFormat>("txt");
  const [exportFilename, setExportFilename] = useState("");
  const [isExporting, setIsExporting] = useState(false);
  const hasStartedRef = useRef(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const conversationIdRef = useRef<string | null>(null);
  const titleGeneratedRef = useRef<Set<string>>(new Set());

  const {
    conversations,
    conversationsLoading,
    messages: dbMessages,
    messagesLoading,
    activeConversationId,
    createConversation,
    saveMessage,
    generateTitle,
    deleteConversation,
    selectConversation,
  } = useToolConversations(id);

  // Sync conversationIdRef
  useEffect(() => {
    conversationIdRef.current = activeConversationId;
  }, [activeConversationId]);

  // Load messages from DB when selecting a past conversation
  useEffect(() => {
    if (activeConversationId && dbMessages.length > 0) {
      setMessages(dbMessages.map((m) => ({ role: m.role as "user" | "assistant", content: m.content })));
      hasStartedRef.current = true;
    }
  }, [activeConversationId, dbMessages]);

  const handleVoiceTranscript = (text: string, role: 'user' | 'assistant', isDone: boolean = false) => {
    if (isDone && text) {
      setMessages(prev => [...prev, { role, content: text }]);
      // Persist voice messages too
      if (conversationIdRef.current) {
        saveMessage(conversationIdRef.current, role, text);
      }
    }
  };

  const { data: profile, isLoading: profileLoading } = useUserProfile();

  const { data: tool, isLoading: toolLoading } = useQuery({
    queryKey: ["tool", id],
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

  const handleSend = useCallback(async (messageContent?: string) => {
    const content = messageContent || input.trim();
    if (!content || !tool) return;

    const userMessage: Message = { role: "user", content };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    // Ensure a conversation exists
    let convId = conversationIdRef.current;
    if (!convId) {
      convId = await createConversation();
      if (!convId) {
        toast.error("Failed to create session.");
        setIsLoading(false);
        return;
      }
      conversationIdRef.current = convId;
    }

    // Save user message to DB
    await saveMessage(convId, "user", content);

    try {
      // Cap context to most recent messages to stay within server-side limits.
      // Also filter empty/whitespace messages so a stray empty row in history
      // doesn't trip server-side validation.
      const MAX_HIST_CHARS = 9500;
      const fullHistory = [...messages, userMessage];
      const trimmedHistory = fullHistory
        .filter((m) => m.content && m.content.trim().length > 0)
        .slice(-40)
        .map((m) =>
          m.content.length > MAX_HIST_CHARS
            ? { ...m, content: "[earlier message truncated]\n…" + m.content.slice(-MAX_HIST_CHARS) }
            : m
        );

      const { data, error } = await supabase.functions.invoke("tool-chat", {
        body: {
          messages: trimmedHistory,
          systemPrompt: tool.system_prompt,
        },
      });

      if (error) throw error;
      if (data.error) {
        toast.error(data.error);
        return;
      }

      const assistantContent = (data.content ?? "").trim();
      if (!assistantContent) {
        toast.error("The assistant returned an empty response. Please try again.");
        return;
      }

      const assistantMessage: Message = { role: "assistant", content: assistantContent };
      setMessages((prev) => [...prev, assistantMessage]);

      // Save assistant message to DB (only when non-empty)
      await saveMessage(convId!, "assistant", assistantContent);

      // Generate title after first exchange
      if (convId && !titleGeneratedRef.current.has(convId)) {
        titleGeneratedRef.current.add(convId);
        generateTitle(convId, content, assistantContent);
      }
    } catch (error) {
      console.error("Chat error:", error);
      const { extractFriendlyError } = await import("@/utils/friendly-errors");
      const msg = await extractFriendlyError(error, "Prompt generator");
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  }, [input, tool, messages, createConversation, saveMessage, generateTitle]);

  const handleStartConversation = useCallback(() => {
    if (hasStartedRef.current) return;
    hasStartedRef.current = true;
    handleSend("Hello! I'd like to get started.");
  }, [handleSend]);

  const handleNewSession = useCallback(() => {
    selectConversation(null);
    conversationIdRef.current = null;
    setMessages([]);
    hasStartedRef.current = false;
    titleGeneratedRef.current = new Set();
    setSidebarOpen(false);
  }, [selectConversation]);

  const handleSelectConversation = useCallback((convId: string) => {
    selectConversation(convId);
    conversationIdRef.current = convId;
    titleGeneratedRef.current.add(convId); // Don't re-generate title for existing
    setSidebarOpen(false);
  }, [selectConversation]);

  const handleDeleteConversation = useCallback(async (convId: string) => {
    await deleteConversation(convId);
    if (conversationIdRef.current === convId) {
      handleNewSession();
    }
  }, [deleteConversation, handleNewSession]);

  const defaultExportFilename = useCallback(() => {
    const safeTitle = (tool?.title || "conversation").replace(/[^a-z0-9]+/gi, "-").toLowerCase();
    return `${safeTitle}-${new Date().toISOString().slice(0, 10)}`;
  }, [tool]);

  const openExportDialog = useCallback(() => {
    if (messages.length === 0) {
      toast.error("No conversation to export yet.");
      return;
    }
    setExportFilename(defaultExportFilename());
    setExportFormat("txt");
    setExportDialogOpen(true);
  }, [messages.length, defaultExportFilename]);

  const buildExportText = useCallback((format: ExportFormat) => {
    const title = tool?.title || "Conversation";
    const exportedAt = new Date().toLocaleString();
    const assistantLabel = title.toUpperCase();

    if (format === "json") {
      return JSON.stringify(
        {
          title,
          exportedAt,
          messages: messages.map((m) => ({ role: m.role, content: m.content })),
        },
        null,
        2
      );
    }

    if (format === "md") {
      const header = `# ${title}\n\n_Exported ${exportedAt}_\n\n---\n\n`;
      const body = messages
        .map((m) => `**${m.role === "user" ? "You" : title}:**\n\n${m.content}`)
        .join("\n\n---\n\n");
      return header + body + "\n";
    }

    // txt
    const header = `${title}\nExported ${exportedAt}\n\n${"=".repeat(60)}\n\n`;
    const body = messages
      .map((m) => `${m.role === "user" ? "YOU" : assistantLabel}:\n\n${m.content}`)
      .join("\n\n" + "-".repeat(60) + "\n\n");
    return header + body + "\n";
  }, [messages, tool]);

  const generateConversationPdf = useCallback(() => {
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 15;
    const contentWidth = pageWidth - margin * 2;
    let y = margin;

    const ensureSpace = (needed: number) => {
      if (y + needed > pageHeight - margin) {
        doc.addPage();
        y = margin;
      }
    };

    const sanitizeForPdf = (text: string): string => {
      return text
        .replace(/\u2014/g, "--")
        .replace(/\u2013/g, "-")
        .replace(/\u2026/g, "...")
        .replace(/\u2018/g, "'")
        .replace(/\u2019/g, "'")
        .replace(/\u201C/g, '"')
        .replace(/\u201D/g, '"')
        .replace(/[^\x00-\x7F]/g, (ch) => {
          const code = ch.charCodeAt(0);
          if (code >= 0xC0 && code <= 0xFF) return ch;
          return "?";
        });
    };

    const cleanForPdf = (text: string): string => {
      return sanitizeForPdf(
        text
          .replace(/\*\*(.*?)\*\*/g, "$1")
          .replace(/\*(.*?)\*/g, "$1")
          .replace(/`(.*?)`/g, "$1")
          .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      );
    };

    // Title
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(30, 30, 30);
    const title = cleanForPdf(tool?.title || "Conversation");
    const wrappedTitle = doc.splitTextToSize(title, contentWidth);
    doc.text(wrappedTitle, margin, y);
    y += wrappedTitle.length * 8 + 4;

    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(120, 120, 120);
    doc.text(`Exported ${new Date().toLocaleString()}`, margin, y);
    y += 10;

    doc.setDrawColor(200, 200, 200);
    doc.line(margin, y, pageWidth - margin, y);
    y += 8;

    messages.forEach((m) => {
      const roleLabel = m.role === "user" ? "You" : cleanForPdf(tool?.title || "Assistant");
      const fontSize = 10;
      const lineHeight = fontSize * 0.45;

      // Role label
      doc.setFontSize(fontSize);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(60, 60, 60);
      ensureSpace(lineHeight + 2);
      doc.text(`${roleLabel}:`, margin, y);
      y += lineHeight + 2;

      // Content
      doc.setFont("helvetica", "normal");
      doc.setTextColor(30, 30, 30);
      const content = cleanForPdf(m.content);
      const wrapped = doc.splitTextToSize(content, contentWidth);

      wrapped.forEach((line: string) => {
        ensureSpace(lineHeight + 1);
        doc.text(line, margin, y);
        y += lineHeight + 1;
      });

      y += 6;
    });

    return doc;
  }, [messages, tool]);

  const handleExportConversation = useCallback(async () => {
    if (messages.length === 0) {
      toast.error("No conversation to export yet.");
      return;
    }

    setIsExporting(true);
    try {
      const rawName = exportFilename.trim() || defaultExportFilename();
      const safeName = rawName.replace(/[^a-z0-9\-_\s]/gi, "").trim() || "conversation";
      const filename = `${safeName}.${exportFormat}`;

      if (exportFormat === "pdf") {
        const doc = generateConversationPdf();
        const dataUrl = doc.output("dataurlstring");
        await mobileDownload(dataUrl, filename, { toast: (msg) => toast.info(msg) });
      } else {
        const text = buildExportText(exportFormat);
        const mimeType = exportFormat === "json" ? "application/json" : exportFormat === "md" ? "text/markdown" : "text/plain";
        const blob = new Blob([text], { type: `${mimeType};charset=utf-8` });
        const url = URL.createObjectURL(blob);
        try {
          await mobileDownload(url, filename, { toast: (msg) => toast.info(msg) });
        } finally {
          setTimeout(() => URL.revokeObjectURL(url), 60000);
        }
      }

      toast.success(`Conversation exported as ${exportFormat.toUpperCase()}!`);
      setExportDialogOpen(false);
    } catch (error) {
      console.error("Export error:", error);
      toast.error("Export failed. Please try again.");
    } finally {
      setIsExporting(false);
    }
  }, [messages.length, exportFilename, exportFormat, defaultExportFilename, buildExportText, generateConversationPdf]);

  // Auto-resume the most recent conversation on mount
  useEffect(() => {
    if (!conversationsLoading && conversations.length > 0 && !activeConversationId && !hasStartedRef.current) {
      handleSelectConversation(conversations[0].id);
    }
  }, [conversationsLoading, conversations, activeConversationId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  if (profileLoading) {
    return (
      <div className="min-h-screen rounded-2xl bg-background">
        <div className="container mx-auto px-4 py-8 max-w-6xl">
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        </div>
      </div>
    );
  }

  if (!profile?.is_elite && !profile?.is_beast && !profile?.is_admin) {
    return (
      <div className="min-h-screen rounded-2xl bg-background">
        <div className="container mx-auto px-4 py-8 max-w-6xl">
          <Alert>
            <AlertDescription>
              Tools are available for Elite and Beast members. Please upgrade your membership to access this feature.
            </AlertDescription>
          </Alert>
        </div>
      </div>
    );
  }

  if (toolLoading) {
    return (
      <div className="min-h-screen rounded-2xl bg-background">
        <div className="container mx-auto px-4 py-8 max-w-6xl">
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        </div>
      </div>
    );
  }

  if (!tool) {
    return (
      <div className="min-h-screen rounded-2xl bg-background">
        <div className="container mx-auto px-4 py-8 max-w-6xl">
          <Alert>
            <AlertDescription>Tool not found.</AlertDescription>
          </Alert>
        </div>
      </div>
    );
  }

  const renderMessages = () => (
    <>
      {messages.map((msg, idx) => (
        <div
          key={idx}
          className={`p-6 rounded-sm ${
            msg.role === "user"
              ? "bg-primary/10 ml-12"
              : "bg-muted mr-12"
          }`}
        >
          {msg.role === "assistant" ? (
            <div className="prose prose-sm max-w-none dark:prose-invert">
              <ReactMarkdown
                components={{
                  p: ({ children }) => <p className="mb-4 last:mb-0 leading-relaxed">{children}</p>,
                  ul: ({ children }) => <ul className="space-y-2 my-4">{children}</ul>,
                  ol: ({ children }) => <ol className="space-y-2 my-4">{children}</ol>,
                  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
                  strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
                  h1: ({ children }) => <h1 className="text-xl font-bold mb-3 mt-6 first:mt-0">{children}</h1>,
                  h2: ({ children }) => <h2 className="text-lg font-semibold mb-3 mt-5 first:mt-0">{children}</h2>,
                  h3: ({ children }) => <h3 className="text-base font-semibold mb-2 mt-4 first:mt-0">{children}</h3>,
                }}
              >
                {msg.content}
              </ReactMarkdown>
            </div>
          ) : (
            <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
          )}
        </div>
      ))}
    </>
  );

  return (
    <div className="min-h-screen rounded-2xl bg-background">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="max-w-4xl mx-auto">
          <Card className="glass-card mb-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-4">
                {tool.image_url && (
                  <img
                    src={tool.image_url}
                    alt={tool.title}
                    className="w-16 h-16 object-cover rounded-sm"
                  />
                )}
                <div className="flex-1">
                  <h2>{tool.title}</h2>
                  {tool.description && (
                    <p className="text-sm text-muted-foreground font-normal mt-2">
                      {tool.description}
                    </p>
                  )}
                </div>
                <Button
                  variant="outline"
                  size="icon"
                  className="shrink-0"
                  onClick={openExportDialog}
                  disabled={messages.length === 0}
                  title="Export conversation"
                >
                  <Download className="h-4 w-4" />
                </Button>
                <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
                  <SheetTrigger asChild>
                    <Button variant="outline" size="icon" className="shrink-0 relative">
                      <History className="h-4 w-4" />
                      {conversations.length > 0 && (
                        <Badge className="absolute -top-2 -right-2 h-5 w-5 p-0 flex items-center justify-center text-[10px]">
                          {conversations.length}
                        </Badge>
                      )}
                    </Button>
                  </SheetTrigger>
                  <SheetContent side="right" className="w-72 p-0">
                    <div className="pt-10 h-full">
                      <ToolConversationList
                        conversations={conversations}
                        activeConversationId={activeConversationId}
                        onSelect={handleSelectConversation}
                        onNew={handleNewSession}
                        onDelete={handleDeleteConversation}
                        isLoading={conversationsLoading}
                      />
                    </div>
                  </SheetContent>
                </Sheet>
              </CardTitle>
            </CardHeader>
          </Card>

          <Card className="glass-card">
            <CardContent className="p-6">
              <Tabs value={mode} onValueChange={(v) => setMode(v as 'text' | 'voice')} className="mb-4">
                <TabsList className="grid w-full max-w-md mx-auto grid-cols-2">
                  <TabsTrigger value="text" className="gap-2">
                    <MessageSquare className="h-4 w-4" />
                    Text Chat
                  </TabsTrigger>
                  <TabsTrigger value="voice" className="gap-2">
                    <Mic className="h-4 w-4" />
                    Voice Chat
                  </TabsTrigger>
                </TabsList>

              <TabsContent value="text" className="mt-4">
                <div className="space-y-4 mb-4 min-h-[400px] max-h-[500px] overflow-y-auto pt-2">
                {messagesLoading ? (
                  <div className="flex items-center justify-center h-[400px]">
                    <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-[400px] gap-4">
                    <p className="text-muted-foreground text-center max-w-md">
                      Click the button below to start your conversation
                    </p>
                    <Button 
                      onClick={handleStartConversation}
                      className="btn-glow"
                      size="lg"
                      disabled={isLoading}
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Starting...
                        </>
                      ) : (
                        "Start Conversation"
                      )}
                    </Button>
                  </div>
                ) : (
                  renderMessages()
                )}
                {isLoading && messages.length > 0 && (
                  <div className="flex items-center gap-2 p-4 bg-muted rounded-sm mr-12">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span className="text-muted-foreground">Thinking...</span>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              <div className="flex gap-2">
                <Textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  placeholder="Type your message..."
                  className="min-h-[100px]"
                  disabled={isLoading}
                />
                <Button
                  onClick={() => handleSend()}
                  disabled={!input.trim() || isLoading}
                  size="icon"
                  className="h-[100px] w-12"
                >
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </TabsContent>

            <TabsContent value="voice" className="mt-0">
              <div className="space-y-4 mb-4 min-h-[400px] max-h-[500px] overflow-y-auto">
                {messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-[400px] gap-4">
                    <p className="text-muted-foreground text-center max-w-md">
                      Start voice mode to have a natural conversation
                    </p>
                  </div>
                ) : (
                  messages.map((msg, idx) => (
                    <div
                      key={idx}
                      className={`p-6 rounded-sm ${
                        msg.role === "user"
                          ? "bg-primary/10 ml-12"
                          : "bg-muted mr-12"
                      }`}
                    >
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                    </div>
                  ))
                )}
                <div ref={messagesEndRef} />
              </div>

              <div className="flex justify-center py-4 border-t">
                {tool && (
                  <ToolVoiceInterface 
                    systemPrompt={tool.system_prompt}
                    onTranscript={handleVoiceTranscript}
                  />
                )}
              </div>
            </TabsContent>
            </Tabs>
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={exportDialogOpen} onOpenChange={setExportDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Export Conversation
            </DialogTitle>
            <DialogDescription>
              Choose a file name and format for your conversation export.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="export-filename">File name</Label>
              <Input
                id="export-filename"
                value={exportFilename}
                onChange={(e) => setExportFilename(e.target.value)}
                placeholder={defaultExportFilename()}
                autoFocus
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="export-format">Format</Label>
              <Select value={exportFormat} onValueChange={(v) => setExportFormat(v as ExportFormat)}>
                <SelectTrigger id="export-format">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="z-[250]">
                  <SelectItem value="txt">Plain Text (.txt)</SelectItem>
                  <SelectItem value="md">Markdown (.md)</SelectItem>
                  <SelectItem value="pdf">PDF Document (.pdf)</SelectItem>
                  <SelectItem value="json">JSON (.json)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setExportDialogOpen(false)} disabled={isExporting}>
              Cancel
            </Button>
            <Button onClick={handleExportConversation} disabled={isExporting}>
              {isExporting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Exporting...
                </>
              ) : (
                <>
                  <Download className="mr-2 h-4 w-4" />
                  Export
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
