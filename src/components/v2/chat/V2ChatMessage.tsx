import { useState, useEffect, useMemo, useRef, memo, useCallback } from "react";
import jsPDF from "jspdf";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Copy, Check, Bookmark, FileText, ExternalLink, XCircle, Loader2, FileDown } from "lucide-react";
import ReactMarkdown, { Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import rehypeRaw from "rehype-raw";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { supabase } from "@/integrations/supabase/client";
import { V2FormattedTextEditor } from "./V2FormattedTextEditor";
import { useAuth } from "@/contexts/AuthContext";
import { useUserProfile } from "@/hooks/useUserProfile";
import { V2HtmlCssPreviewBlock } from "./V2HtmlCssPreviewBlock";

/**
 * v2 restyle of src/components/chat/ChatMessage.tsx.
 * Behavior parity: markdown render + streaming typewriter, copy (plain +
 * formatted), remember (chat_memory), PDF export, edit-in-page, stop-generating.
 * Uses v2Toast; sub-blocks (html/css preview, formatted editor) are v2 variants.
 */
interface V2ChatMessageProps {
  role: "user" | "assistant";
  content: string;
  messageId?: string;
  conversationId?: string;
  timestamp?: string;
  isStreaming?: boolean;
  isAnimationIdle?: boolean;
  images?: Array<{ name: string; base64?: string; url: string; path: string }>;
  attachments?: Array<{ name: string; path?: string }>;
  onAnimationIdle?: (idle: boolean) => void;
  onStopGenerating?: () => void;
  rememberCooldown?: boolean;
  streamingMeta?: {
    elapsedSeconds: number;
    isAutoRetrying: boolean;
    retryCount: number;
    maxRetries: number;
  };
}

const formatTimestamp = (timestamp: string) => {
  const date = new Date(timestamp);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins} minute${diffMins > 1 ? "s" : ""} ago`;
  if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? "s" : ""} ago`;
  if (diffDays === 1)
    return `Yesterday at ${date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
  if (diffDays < 7) return `${diffDays} days ago`;

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

const stripMarkdown = (markdown: string): string => {
  return markdown
    .replace(/#{1,6}\s/g, "")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/\*(.+?)\*/g, "$1")
    .replace(/__(.+?)__/g, "$1")
    .replace(/_(.+?)_/g, "$1")
    .replace(/~~(.+?)~~/g, "$1")
    .replace(/`{3}[\s\S]*?`{3}/g, "")
    .replace(/`(.+?)`/g, "$1")
    .replace(/^\s*[-*+]\s/gm, "• ")
    .replace(/^\s*\d+\.\s/gm, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "")
    .replace(/^>\s/gm, "")
    .replace(/---+/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
};

export const markdownComponents: Components = {
  p: ({ children }) => <p className="mb-4 leading-6 last:mb-0 sm:leading-7">{children}</p>,
  h1: ({ children }) => <h1 className="mb-4 mt-8 text-2xl font-bold first:mt-0">{children}</h1>,
  h2: ({ children }) => <h2 className="mb-3 mt-7 text-xl font-semibold first:mt-0">{children}</h2>,
  h3: ({ children }) => <h3 className="mb-3 mt-6 text-lg font-semibold first:mt-0">{children}</h3>,
  h4: ({ children }) => <h4 className="mb-2 mt-5 text-base font-semibold first:mt-0">{children}</h4>,
  ul: ({ children }) => <ul className="my-4 ml-6 list-disc space-y-2">{children}</ul>,
  ol: ({ children }) => <ol className="my-4 ml-6 list-decimal space-y-2">{children}</ol>,
  li: ({ children }) => <li className="pl-1 leading-6 sm:leading-7">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="my-4 border-l-4 border-primary/50 pl-4 italic text-muted-foreground">
      {children}
    </blockquote>
  ),
  code: ({ className, children, ...props }) => {
    const isInline = !className;
    if (isInline) {
      return (
        <code className="rounded bg-muted/60 px-1.5 py-0.5 font-mono text-sm text-primary" {...props}>
          {children}
        </code>
      );
    }
    const lang = /language-(\w+)/.exec(className || "")?.[1]?.toLowerCase();
    if (lang === "html" || lang === "css") {
      const code = String(children ?? "").replace(/\n$/, "");
      return <V2HtmlCssPreviewBlock language={lang} code={code} />;
    }
    return (
      <code className={className} {...props}>
        {children}
      </code>
    );
  },
  pre: ({ children }) => {
    const child: any = Array.isArray(children) ? children[0] : children;
    const childClass: string | undefined = child?.props?.className;
    const lang = /language-(\w+)/.exec(childClass || "")?.[1]?.toLowerCase();
    if (lang === "html" || lang === "css") {
      return <>{children}</>;
    }
    return (
      <pre className="my-5 overflow-x-auto rounded-lg border border-border bg-muted p-4 text-sm">
        {children}
      </pre>
    );
  },
  hr: () => <hr className="my-6 border-border" />,
  a: ({ href, children }) => (
    <a
      href={href}
      className="break-all text-primary underline hover:no-underline"
      target="_blank"
      rel="noopener noreferrer"
    >
      {children}
    </a>
  ),
  strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
  em: ({ children }) => <em className="italic">{children}</em>,
  table: ({ children }) => (
    <div className="my-5 overflow-x-auto">
      <table className="w-full border-collapse border border-border">{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead className="bg-muted/50">{children}</thead>,
  th: ({ children }) => (
    <th className="border border-border px-4 py-2 text-left font-semibold">{children}</th>
  ),
  td: ({ children }) => <td className="border border-border px-4 py-2">{children}</td>,
  details: ({ children }) => (
    <details className="group/details my-4 rounded-lg border border-border/50 bg-muted/30 p-4">
      {children}
    </details>
  ),
  summary: ({ children }) => (
    <summary className="flex cursor-pointer list-none select-none items-center gap-2 font-medium text-muted-foreground transition-colors hover:text-foreground">
      <span className="transition-transform group-open/details:rotate-90">▶</span>
      {children}
    </summary>
  ),
};

const CHARS_PER_SECOND = 160;
const CHARS_PER_SECOND_FAST = 3000;
const MIN_NORMAL_SPEED_CHARS = 300;

interface StreamingContentProps {
  content: string;
  streamDone: boolean;
  onRevealComplete?: () => void;
  onAnimationIdle?: (idle: boolean) => void;
}

const StreamingContent = memo(
  ({ content, streamDone, onRevealComplete, onAnimationIdle }: StreamingContentProps) => {
    const [revealed, setRevealed] = useState(0);
    const rafRef = useRef<number | null>(null);
    const contentLenRef = useRef(content.length);
    const lastTimeRef = useRef<number | null>(null);
    const fractionalRef = useRef(0);
    const completeFiredRef = useRef(false);
    const onCompleteRef = useRef(onRevealComplete);
    const onAnimationIdleRef = useRef(onAnimationIdle);
    const wasIdleRef = useRef(false);
    const revealedRef = useRef(0);

    contentLenRef.current = content.length;
    onCompleteRef.current = onRevealComplete;
    onAnimationIdleRef.current = onAnimationIdle;

    const needsAnimation = revealed < content.length;

    useEffect(() => {
      const isIdle = !needsAnimation && !streamDone;
      if (isIdle !== wasIdleRef.current) {
        wasIdleRef.current = isIdle;
        onAnimationIdleRef.current?.(isIdle);
      }
    }, [needsAnimation, streamDone]);

    useEffect(() => {
      if (!needsAnimation && streamDone && !completeFiredRef.current) {
        completeFiredRef.current = true;
        onCompleteRef.current?.();
      }
    }, [needsAnimation, streamDone]);

    const streamDoneRef = useRef(streamDone);
    streamDoneRef.current = streamDone;

    useEffect(() => {
      if (!needsAnimation) return;

      lastTimeRef.current = null;
      fractionalRef.current = 0;

      const loop = (timestamp: number) => {
        if (lastTimeRef.current === null) {
          lastTimeRef.current = timestamp;
          rafRef.current = requestAnimationFrame(loop);
          return;
        }

        const elapsed = timestamp - lastTimeRef.current;
        lastTimeRef.current = timestamp;

        const canSpeedUp = streamDoneRef.current && revealedRef.current >= MIN_NORMAL_SPEED_CHARS;
        const speed = canSpeedUp ? CHARS_PER_SECOND_FAST : CHARS_PER_SECOND;
        fractionalRef.current += (elapsed / 1000) * speed;
        const charsToAdd = Math.floor(fractionalRef.current);
        fractionalRef.current -= charsToAdd;

        if (charsToAdd > 0) {
          setRevealed((prev) => {
            const target = contentLenRef.current;
            if (prev >= target) return prev;
            const next = Math.min(prev + charsToAdd, target);
            revealedRef.current = next;
            return next;
          });
        }

        rafRef.current = requestAnimationFrame(loop);
      };

      rafRef.current = requestAnimationFrame(loop);
      return () => {
        if (rafRef.current !== null) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
      };
    }, [needsAnimation]);

    const visibleMarkdown = content.slice(0, revealed);

    return (
      <div className="stream-reveal">
        <ReactMarkdown
          remarkPlugins={[remarkGfm, remarkBreaks]}
          rehypePlugins={[rehypeRaw]}
          components={markdownComponents}
        >
          {visibleMarkdown}
        </ReactMarkdown>
      </div>
    );
  },
);
StreamingContent.displayName = "V2StreamingContent";

export const V2ChatMessage = ({
  role,
  content,
  messageId,
  conversationId,
  timestamp,
  isStreaming = false,
  isAnimationIdle = false,
  images,
  onAnimationIdle,
  onStopGenerating,
  rememberCooldown,
  streamingMeta,
  attachments,
}: V2ChatMessageProps) => {
  const { user } = useAuth();
  const [copied, setCopied] = useState(false);
  const [copiedFormatted, setCopiedFormatted] = useState(false);
  const [remembered, setRemembered] = useState(false);
  const [isRemembering, setIsRemembering] = useState(false);
  const [memorySummary, setMemorySummary] = useState<string>("");
  const [exportingPdf, setExportingPdf] = useState(false);

  const { data: profile } = useUserProfile();
  const [showEditor, setShowEditor] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const [typewriterDone, setTypewriterDone] = useState(!isStreaming);
  const prevIsStreamingRef = useRef(isStreaming);

  useEffect(() => {
    if (isStreaming && !prevIsStreamingRef.current) {
      setTypewriterDone(false);
    }
    prevIsStreamingRef.current = isStreaming;
  }, [isStreaming]);

  const handleRevealComplete = useCallback(() => setTypewriterDone(true), []);

  const showTypewriter = isStreaming || (!typewriterDone && role === "assistant");

  const renderedContent = useMemo(() => {
    if (!showTypewriter) {
      return (
        <ReactMarkdown
          remarkPlugins={[remarkGfm, remarkBreaks]}
          rehypePlugins={[rehypeRaw]}
          components={markdownComponents}
        >
          {content}
        </ReactMarkdown>
      );
    }
    return null;
  }, [content, showTypewriter]);

  useEffect(() => {
    if (!messageId) return;
    if (messageId.startsWith("temp-")) return;

    const checkRemembered = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data } = await supabase
        .from("chat_memory")
        .select("summary")
        .eq("original_message_id", messageId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (data) {
        setRemembered(true);
        setMemorySummary(data.summary);
      }
    };

    checkRemembered();
  }, [messageId]);

  const handleCopy = async () => {
    const plainText = stripMarkdown(content);
    await navigator.clipboard.writeText(plainText);
    setCopied(true);
    v2Toast.success({ description: "Copied to clipboard" });
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCopyFormatted = async () => {
    if (!contentRef.current) return;

    try {
      const clone = contentRef.current.cloneNode(true) as HTMLElement;

      const allElements = clone.querySelectorAll("*");
      allElements.forEach((el) => {
        el.removeAttribute("style");
        el.removeAttribute("class");
      });
      clone.removeAttribute("style");
      clone.removeAttribute("class");

      const cleanHtml = clone.innerHTML;
      const plainText = clone.innerText;

      await navigator.clipboard.write([
        new ClipboardItem({
          "text/html": new Blob([cleanHtml], { type: "text/html" }),
          "text/plain": new Blob([plainText], { type: "text/plain" }),
        }),
      ]);

      setCopiedFormatted(true);
      v2Toast.success({ description: "Formatted text copied!" });
      setTimeout(() => setCopiedFormatted(false), 2000);
    } catch (error) {
      console.error("Rich copy failed, using fallback:", error);

      const tempDiv = document.createElement("div");
      tempDiv.innerText = contentRef.current.innerText;
      tempDiv.style.position = "fixed";
      tempDiv.style.left = "-9999px";
      document.body.appendChild(tempDiv);

      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(tempDiv);
      selection?.removeAllRanges();
      selection?.addRange(range);
      document.execCommand("copy");
      selection?.removeAllRanges();
      document.body.removeChild(tempDiv);

      setCopiedFormatted(true);
      v2Toast.success({ description: "Formatted text copied!" });
      setTimeout(() => setCopiedFormatted(false), 2000);
    }
  };

  const handleManualCopy = (e: React.ClipboardEvent) => {
    const selection = window.getSelection();
    if (selection && selection.toString().trim()) {
      e.preventDefault();
      e.clipboardData.setData("text/plain", selection.toString());
    }
  };

  const handleRemember = async () => {
    if (!messageId || isRemembering) return;

    if (messageId.startsWith("temp-") || messageId.startsWith("done-") || rememberCooldown) {
      v2Toast.error({ description: "Message is still saving — please try again in a moment" });
      return;
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    if (!remembered) {
      const { data: existing } = await supabase
        .from("chat_memory")
        .select("summary")
        .eq("original_message_id", messageId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (existing) {
        setRemembered(true);
        setMemorySummary(existing.summary);
        v2Toast({ description: "Already saved to memory" });
        return;
      }
    }

    if (remembered) {
      try {
        const { error } = await supabase
          .from("chat_memory")
          .delete()
          .eq("original_message_id", messageId)
          .eq("user_id", user.id);

        if (error) throw error;

        setRemembered(false);
        setMemorySummary("");
        v2Toast.success({ description: "Removed from memory" });
      } catch (error) {
        console.error("Error un-remembering message:", error);
        v2Toast.error({ description: "Failed to remove from memory" });
      }
      return;
    }

    setIsRemembering(true);
    try {
      const pathParts = window.location.pathname.split("/");
      const conversationIdFromPath = pathParts[pathParts.length - 1];

      const { data, error } = await supabase.functions.invoke("create-memory-summary", {
        body: {
          messageId,
          conversationId: conversationIdFromPath,
        },
      });

      if (error) throw error;

      setRemembered(true);
      setMemorySummary(data.summary);
      v2Toast.success({ description: "Saved to memory ✓" });
    } catch (error) {
      console.error("Error remembering message:", error);
      v2Toast.error({ description: "Couldn't create summary, try again?" });
    } finally {
      setIsRemembering(false);
    }
  };

  const canExportPdf = role === "assistant" && content && content.length > 0;

  const handleExportPdf = async () => {
    if (!content) return;
    setExportingPdf(true);
    try {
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

      const decodeEntities = (text: string): string => {
        return text
          .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
          .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)))
          .replace(/&amp;/g, "&")
          .replace(/&lt;/g, "<")
          .replace(/&gt;/g, ">")
          .replace(/&quot;/g, '"')
          .replace(/&apos;/g, "'")
          .replace(/&mdash;/g, "--")
          .replace(/&ndash;/g, "-")
          .replace(/&hellip;/g, "...")
          .replace(/&rsquo;/g, "'")
          .replace(/&lsquo;/g, "'")
          .replace(/&rdquo;/g, '"')
          .replace(/&ldquo;/g, '"')
          .replace(/&nbsp;/g, " ");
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
            if (code >= 0xc0 && code <= 0xff) return ch;
            return "?";
          });
      };

      const cleanForPdf = (text: string): string => {
        let cleaned = text
          .replace(/\*\*(.*?)\*\*/g, "$1")
          .replace(/\*(.*?)\*/g, "$1")
          .replace(/`(.*?)`/g, "$1")
          .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
          .replace(/^[-*+]\s+/, "\u2022 ")
          .replace(/^\d+\.\s+/, (m) => m);
        return sanitizeForPdf(decodeEntities(cleaned));
      };

      doc.setFontSize(8);
      doc.setTextColor(140, 140, 140);
      doc.text("Revven AI Export", margin, y);
      doc.text(new Date().toLocaleDateString(), pageWidth - margin, y, { align: "right" });
      y += 8;
      doc.setDrawColor(200, 200, 200);
      doc.line(margin, y, pageWidth - margin, y);
      y += 6;

      const rawLines = content.split("\n");
      let inTable = false;
      const tableRows: string[][] = [];

      const flushTable = () => {
        if (tableRows.length === 0) return;

        const numCols = tableRows[0].length;
        const colWidth = contentWidth / numCols;
        const cellPadding = 2;
        const cellFontSize = 8;
        doc.setFontSize(cellFontSize);

        for (let rowIdx = 0; rowIdx < tableRows.length; rowIdx++) {
          const row = tableRows[rowIdx];
          const isBoldRow = rowIdx === 0;

          let maxLines = 1;
          const wrappedCells: string[][] = [];
          for (let c = 0; c < numCols; c++) {
            const cellText = cleanForPdf(row[c] || "");
            doc.setFont("helvetica", isBoldRow ? "bold" : "normal");
            const lines = doc.splitTextToSize(cellText, colWidth - cellPadding * 2);
            wrappedCells.push(lines);
            if (lines.length > maxLines) maxLines = lines.length;
          }

          const rowHeight = maxLines * (cellFontSize * 0.45) + cellPadding * 2;
          ensureSpace(rowHeight + 2);

          for (let c = 0; c < numCols; c++) {
            const cellX = margin + c * colWidth;
            doc.setDrawColor(180, 180, 180);
            doc.rect(cellX, y, colWidth, rowHeight);

            if (isBoldRow) {
              doc.setFillColor(240, 240, 240);
              doc.rect(cellX, y, colWidth, rowHeight, "F");
              doc.rect(cellX, y, colWidth, rowHeight, "S");
            }

            doc.setFont("helvetica", isBoldRow ? "bold" : "normal");
            doc.setTextColor(30, 30, 30);
            doc.text(wrappedCells[c], cellX + cellPadding, y + cellPadding + cellFontSize * 0.35);
          }

          y += rowHeight;
        }

        y += 4;
        tableRows.length = 0;
        inTable = false;
      };

      for (const rawLine of rawLines) {
        const trimmed = rawLine.trim();

        if (/^\|[\s\-:|]+\|$/.test(trimmed)) {
          inTable = true;
          continue;
        }

        if (/^\|.*\|$/.test(trimmed)) {
          const cells = trimmed.split("|").slice(1, -1).map((c) => c.trim());
          tableRows.push(cells);
          inTable = true;
          continue;
        }

        if (inTable) {
          flushTable();
        }

        if (!trimmed) {
          y += 3;
          continue;
        }

        if (/^[-*_]{3,}$/.test(trimmed)) {
          ensureSpace(4);
          doc.setDrawColor(200, 200, 200);
          doc.line(margin, y + 1, pageWidth - margin, y + 1);
          y += 4;
          continue;
        }

        let fontSize = 10;
        let isBold = false;
        let displayText = trimmed;

        if (trimmed.startsWith("### ")) {
          fontSize = 12;
          isBold = true;
          displayText = trimmed.replace(/^###\s*/, "");
        } else if (trimmed.startsWith("## ")) {
          fontSize = 14;
          isBold = true;
          displayText = trimmed.replace(/^##\s*/, "");
        } else if (trimmed.startsWith("# ")) {
          fontSize = 16;
          isBold = true;
          displayText = trimmed.replace(/^#\s*/, "");
        } else if (trimmed.startsWith("**") && trimmed.endsWith("**")) {
          isBold = true;
          displayText = trimmed.replace(/^\*\*|\*\*$/g, "");
        }

        displayText = cleanForPdf(displayText);

        doc.setFontSize(fontSize);
        doc.setFont("helvetica", isBold ? "bold" : "normal");
        doc.setTextColor(30, 30, 30);

        const wrapped = doc.splitTextToSize(displayText, contentWidth);
        const lineHeight = fontSize * 0.45;

        for (let li = 0; li < wrapped.length; li++) {
          ensureSpace(lineHeight + 2);
          doc.text(wrapped[li], margin, y);
          y += lineHeight;
        }
        y += isBold ? 4 : 2;
      }

      if (tableRows.length > 0) {
        flushTable();
      }

      doc.save(`revven-export-${Date.now()}.pdf`);
      v2Toast.success({ description: "PDF downloaded!" });
    } catch (err: any) {
      console.error("PDF export failed:", err);
      v2Toast.error({ description: err.message || "Failed to export PDF" });
    } finally {
      setExportingPdf(false);
    }
  };

  if (isStreaming && !content) {
    return null;
  }

  return (
    <div
      className={`group flex flex-col px-4 py-3 sm:px-6 sm:py-4 ${
        role === "user" ? "items-end" : "items-start"
      }`}
      onCopy={handleManualCopy}
    >
      {timestamp && (
        <span className="mb-1 px-1 text-xs text-muted-foreground opacity-0 transition-opacity group-hover:opacity-60">
          {formatTimestamp(timestamp)}
        </span>
      )}

      <div className={`flex w-full gap-0 sm:gap-3 ${role === "user" ? "flex-row-reverse" : "flex-row"}`}>
        {role === "user" ? (
          <Avatar className="hidden h-9 w-9 flex-shrink-0 sm:flex">
            {profile?.avatar_url && <AvatarImage src={profile.avatar_url} alt="You" />}
            <AvatarFallback className="bg-primary text-primary-foreground">
              {profile?.display_name?.[0]?.toUpperCase() || user?.email?.[0]?.toUpperCase() || "U"}
            </AvatarFallback>
          </Avatar>
        ) : (
          <Avatar className="hidden h-9 w-9 flex-shrink-0 sm:flex">
            <AvatarFallback className="bg-muted">R</AvatarFallback>
          </Avatar>
        )}

        <div
          className={`flex min-w-0 flex-col gap-1 ${
            role === "user" ? "max-w-[90%] sm:max-w-[80%]" : "max-w-[95%] sm:max-w-[90%]"
          }`}
        >
          <div
            className={`w-auto min-w-0 max-w-full rounded-2xl px-4 py-3 ${
              role === "user" ? "bg-primary/10" : "bg-muted/50"
            }`}
          >
            {role === "user" && images && images.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-2">
                {images.map((image, idx) => {
                  const src = image.base64 || image.url;
                  if (!src) return null;
                  return (
                    <div key={idx} className="relative min-h-[80px] min-w-[80px]">
                      <img
                        src={src}
                        alt={image.name}
                        className="max-h-[180px] max-w-[180px] cursor-pointer rounded-lg border border-border/50 object-cover transition-opacity hover:opacity-90"
                        loading="eager"
                        onClick={() => window.open(image.url || image.base64, "_blank")}
                      />
                    </div>
                  );
                })}
              </div>
            )}
            {role === "user" && attachments && attachments.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-2">
                {attachments.map((file, idx) => (
                  <div
                    key={idx}
                    className="inline-flex max-w-[220px] items-center gap-1.5 rounded-md border border-border/50 bg-background/60 px-2.5 py-1.5 text-xs"
                  >
                    <FileText className="h-3.5 w-3.5 flex-shrink-0 text-muted-foreground" />
                    <span className="truncate text-foreground/80">{file.name}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="max-w-full cursor-text select-text overflow-x-auto text-sm text-foreground [overflow-wrap:anywhere] sm:text-base">
              {role === "assistant" ? (
                <div className="relative" ref={contentRef}>
                  {showTypewriter ? (
                    <StreamingContent
                      content={content}
                      streamDone={!isStreaming}
                      onRevealComplete={handleRevealComplete}
                      onAnimationIdle={onAnimationIdle}
                    />
                  ) : (
                    renderedContent
                  )}
                </div>
              ) : (
                <p className="m-0 whitespace-pre-wrap leading-6 text-foreground sm:leading-7">{content}</p>
              )}
            </div>

            {isStreaming && isAnimationIdle && (
              <div className="flex items-center gap-1.5 pt-2">
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/40" style={{ animationDelay: "0ms" }} />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/40" style={{ animationDelay: "150ms" }} />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/40" style={{ animationDelay: "300ms" }} />
                <span className="ml-1.5 text-xs text-muted-foreground">
                  {streamingMeta?.isAutoRetrying
                    ? `Reconnecting... (${streamingMeta.retryCount}/${streamingMeta.maxRetries})`
                    : "Revven is thinking..."}
                </span>
              </div>
            )}

            {canExportPdf && !isStreaming && (
              <Button
                variant="ghost"
                onClick={handleExportPdf}
                disabled={exportingPdf}
                className="mt-3 flex h-auto w-fit items-center gap-1.5 rounded-none border-t border-border/30 px-0 pb-0 pt-2 text-xs font-normal text-muted-foreground transition-colors hover:bg-transparent hover:text-foreground"
              >
                {exportingPdf ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileDown className="h-3.5 w-3.5" />}
                {exportingPdf ? "Generating PDF..." : "Download as PDF"}
              </Button>
            )}
          </div>

          <div
            className={`flex items-center gap-0.5 transition-opacity ${
              isStreaming ? "opacity-100" : "md:opacity-0 md:group-hover:opacity-100"
            } ${role === "user" ? "justify-end" : "justify-start"}`}
          >
            {isStreaming && onStopGenerating ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={onStopGenerating}
                className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-destructive"
                data-testid="button-stop-generating"
              >
                <XCircle className="h-3.5 w-3.5" />
                Stop generating
              </Button>
            ) : (
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-muted-foreground"
                  onClick={handleCopy}
                  title="Copy"
                  aria-label="Copy message"
                  data-testid="button-copy"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                </Button>

                {role === "assistant" && (
                  <>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground"
                      onClick={handleCopyFormatted}
                      title="Copy with formatting"
                      aria-label="Copy message with formatting"
                      data-testid="button-copy-formatted"
                    >
                      {copiedFormatted ? <Check className="h-3.5 w-3.5" /> : <FileText className="h-3.5 w-3.5" />}
                    </Button>

                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground"
                      onClick={() => setShowEditor(true)}
                      title="Edit in page"
                      aria-label="Edit message in page"
                      data-testid="button-edit-in-page"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Button>

                    {canExportPdf && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground"
                        onClick={handleExportPdf}
                        disabled={exportingPdf}
                        title="Download as PDF"
                        aria-label="Download message as PDF"
                        data-testid="button-export-pdf"
                      >
                        {exportingPdf ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileDown className="h-3.5 w-3.5" />}
                      </Button>
                    )}
                  </>
                )}
              </>
            )}

            {!isStreaming && role === "assistant" && messageId && (
              <Button
                variant="ghost"
                size="icon"
                className={`h-7 w-7 ${remembered ? "text-primary" : "text-muted-foreground"}`}
                onClick={handleRemember}
                disabled={isRemembering || rememberCooldown}
                title={
                  rememberCooldown
                    ? "Saving message..."
                    : memorySummary
                      ? `Summary: ${memorySummary}`
                      : remembered
                        ? "Remove from memory"
                        : "Remember this"
                }
                aria-label="Remember this message"
                data-testid="button-remember"
              >
                {isRemembering ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Bookmark className={`h-3.5 w-3.5 ${remembered ? "fill-current" : ""}`} />
                )}
              </Button>
            )}
          </div>
        </div>
      </div>
      <V2FormattedTextEditor open={showEditor} onOpenChange={setShowEditor} content={content} />
    </div>
  );
};
