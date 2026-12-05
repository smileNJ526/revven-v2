import { useState, useEffect, useMemo, useRef, memo, useCallback } from "react";
import jsPDF from "jspdf";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Copy, Check, Bookmark, FileText, ExternalLink, XCircle, Loader2, FileDown } from "lucide-react";
import ReactMarkdown, { Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import rehypeRaw from "rehype-raw";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { FormattedTextEditor } from "./FormattedTextEditor";
import { useAuth } from "@/contexts/AuthContext";
import { useUserProfile } from "@/hooks/useUserProfile";
import { HtmlCssPreviewBlock } from "./HtmlCssPreviewBlock";

interface ChatMessageProps {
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
  if (diffMins < 60) return `${diffMins} minute${diffMins > 1 ? 's' : ''} ago`;
  if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
  if (diffDays === 1) return `Yesterday at ${date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
  if (diffDays < 7) return `${diffDays} days ago`;
  
  return date.toLocaleDateString('en-US', { 
    month: 'short', 
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
};

// Strip markdown formatting for clean plain text copying
const stripMarkdown = (markdown: string): string => {
  return markdown
    .replace(/#{1,6}\s/g, '')               // Remove headers: # ## ###
    .replace(/\*\*(.+?)\*\*/g, '$1')         // Bold: **text** → text
    .replace(/\*(.+?)\*/g, '$1')             // Italic: *text* → text
    .replace(/__(.+?)__/g, '$1')             // Bold: __text__ → text
    .replace(/_(.+?)_/g, '$1')               // Italic: _text_ → text
    .replace(/~~(.+?)~~/g, '$1')             // Strikethrough: ~~text~~ → text
    .replace(/`{3}[\s\S]*?`{3}/g, '')        // Remove code blocks
    .replace(/`(.+?)`/g, '$1')               // Inline code: `code` → code
    .replace(/^\s*[-*+]\s/gm, '• ')          // Bullet lists: - item → • item
    .replace(/^\s*\d+\.\s/gm, '')            // Numbered lists: 1. item → item
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') // Links: [text](url) → text
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '')  // Remove images
    .replace(/^>\s/gm, '')                   // Remove blockquotes: > text → text
    .replace(/---+/g, '')                    // Remove horizontal rules
    .replace(/\n{3,}/g, '\n\n')              // Collapse multiple newlines
    .trim();
};

// Custom components for ReactMarkdown with proper spacing
const markdownComponents: Components = {
  p: ({ children }) => <p className="mb-4 last:mb-0 leading-6 sm:leading-7">{children}</p>,
  h1: ({ children }) => <h1 className="text-2xl font-bold mt-8 mb-4 first:mt-0">{children}</h1>,
  h2: ({ children }) => <h2 className="text-xl font-semibold mt-7 mb-3 first:mt-0">{children}</h2>,
  h3: ({ children }) => <h3 className="text-lg font-semibold mt-6 mb-3 first:mt-0">{children}</h3>,
  h4: ({ children }) => <h4 className="text-base font-semibold mt-5 mb-2 first:mt-0">{children}</h4>,
  ul: ({ children }) => <ul className="my-4 ml-6 list-disc space-y-2">{children}</ul>,
  ol: ({ children }) => <ol className="my-4 ml-6 list-decimal space-y-2">{children}</ol>,
  li: ({ children }) => <li className="leading-6 sm:leading-7 pl-1">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="my-4 border-l-4 border-primary/50 pl-4 italic text-muted-foreground">
      {children}
    </blockquote>
  ),
  code: ({ className, children, ...props }) => {
    const isInline = !className;
    if (isInline) {
      return (
        <code className="bg-muted/60 text-primary px-1.5 py-0.5 rounded text-sm font-mono" {...props}>
          {children}
        </code>
      );
    }
    const lang = /language-(\w+)/.exec(className || "")?.[1]?.toLowerCase();
    if (lang === "html" || lang === "css") {
      const code = String(children ?? "").replace(/\n$/, "");
      return <HtmlCssPreviewBlock language={lang} code={code} />;
    }
    return (
      <code className={className} {...props}>
        {children}
      </code>
    );
  },
  pre: ({ children }) => {
    // If the inner code block is html/css, render without the <pre> wrapper
    // since HtmlCssPreviewBlock provides its own container.
    const child: any = Array.isArray(children) ? children[0] : children;
    const childClass: string | undefined = child?.props?.className;
    const lang = /language-(\w+)/.exec(childClass || "")?.[1]?.toLowerCase();
    if (lang === "html" || lang === "css") {
      return <>{children}</>;
    }
    return (
      <pre className="my-5 p-4 bg-muted border border-border rounded-lg overflow-x-auto text-sm">
        {children}
      </pre>
    );
  },
  hr: () => <hr className="my-6 border-border" />,
  a: ({ href, children }) => (
    <a href={href} className="text-primary underline hover:no-underline break-all" target="_blank" rel="noopener noreferrer">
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
  th: ({ children }) => <th className="border border-border px-4 py-2 text-left font-semibold">{children}</th>,
  td: ({ children }) => <td className="border border-border px-4 py-2">{children}</td>,
  // Extended thinking support - render <details> and <summary> for collapsible thinking blocks
  details: ({ children }) => (
    <details className="my-4 p-4 bg-muted/30 rounded-lg border border-border/50 group/details">
      {children}
    </details>
  ),
  summary: ({ children }) => (
    <summary className="cursor-pointer font-medium text-muted-foreground hover:text-foreground transition-colors select-none list-none flex items-center gap-2">
      <span className="transition-transform group-open/details:rotate-90">▶</span>
      {children}
    </summary>
  ),
};

const CHARS_PER_SECOND = 160;
const CHARS_PER_SECOND_FAST = 3000;

interface StreamingContentProps {
  content: string;
  streamDone: boolean;
  onRevealComplete?: () => void;
  onAnimationIdle?: (idle: boolean) => void;
}

const MIN_NORMAL_SPEED_CHARS = 300;

const formatElapsed = (seconds = 0) => {
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return remainder ? `${minutes}m ${remainder}s` : `${minutes}m`;
};

const StreamingContent = memo(({ content, streamDone, onRevealComplete, onAnimationIdle }: StreamingContentProps) => {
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
        setRevealed(prev => {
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
});

export const ChatMessage = ({ 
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
  attachments
}: ChatMessageProps) => {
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

  // Check if message is already remembered
  useEffect(() => {
    if (!messageId) return;
    
    // Skip if this is a temporary message ID (not a UUID)
    if (messageId.startsWith('temp-')) return;
    
    const checkRemembered = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data } = await supabase
        .from('chat_memory')
        .select('summary')
        .eq('original_message_id', messageId)
        .eq('user_id', user.id)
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
    toast.success("Copied to clipboard");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCopyFormatted = async () => {
    if (!contentRef.current) return;

    try {
      // Clone the rendered HTML and strip all inline styles, classes, and theme colors
      const clone = contentRef.current.cloneNode(true) as HTMLElement;
      
      // Remove all style attributes and class attributes to prevent theme colors in Word
      const allElements = clone.querySelectorAll('*');
      allElements.forEach(el => {
        el.removeAttribute('style');
        el.removeAttribute('class');
      });
      clone.removeAttribute('style');
      clone.removeAttribute('class');
      
      const cleanHtml = clone.innerHTML;
      const plainText = clone.innerText;

      // Use ClipboardItem API for rich text copying
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/html': new Blob([cleanHtml], { type: 'text/html' }),
          'text/plain': new Blob([plainText], { type: 'text/plain' }),
        }),
      ]);

      setCopiedFormatted(true);
      toast.success("Formatted text copied!");
      setTimeout(() => setCopiedFormatted(false), 2000);
    } catch (error) {
      // Fallback for browsers that don't support ClipboardItem
      console.error('Rich copy failed, using fallback:', error);
      
      const tempDiv = document.createElement('div');
      // Use plain text fallback to avoid theme styling issues
      tempDiv.innerText = contentRef.current.innerText;
      tempDiv.style.position = 'fixed';
      tempDiv.style.left = '-9999px';
      document.body.appendChild(tempDiv);

      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(tempDiv);
      selection?.removeAllRanges();
      selection?.addRange(range);
      document.execCommand('copy');
      selection?.removeAllRanges();
      document.body.removeChild(tempDiv);

      setCopiedFormatted(true);
      toast.success("Formatted text copied!");
      setTimeout(() => setCopiedFormatted(false), 2000);
    }
  };

  // Intercept manual copy to strip formatting/styling (fixes white text issue)
  const handleManualCopy = (e: React.ClipboardEvent) => {
    const selection = window.getSelection();
    if (selection && selection.toString().trim()) {
      e.preventDefault();
      // Copy as plain text only - no styling/colors
      e.clipboardData.setData('text/plain', selection.toString());
    }
  };

  const handleRemember = async () => {
    if (!messageId || isRemembering) return;
    
    if (messageId.startsWith('temp-') || messageId.startsWith('done-') || rememberCooldown) {
      toast.error("Message is still saving — please try again in a moment");
      return;
    }
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    if (!remembered) {
      const { data: existing } = await supabase
        .from('chat_memory')
        .select('summary')
        .eq('original_message_id', messageId)
        .eq('user_id', user.id)
        .maybeSingle();

      if (existing) {
        setRemembered(true);
        setMemorySummary(existing.summary);
        toast.info("Already saved to memory");
        return;
      }
    }

    if (remembered) {
      try {
        const { error } = await supabase
          .from('chat_memory')
          .delete()
          .eq('original_message_id', messageId)
          .eq('user_id', user.id);

        if (error) throw error;
        
        setRemembered(false);
        setMemorySummary("");
        toast.success("Removed from memory");
      } catch (error) {
        console.error('Error un-remembering message:', error);
        toast.error("Failed to remove from memory");
      }
      return;
    }

    // Create new memory with summary
    setIsRemembering(true);
    try {
      // Get conversation ID from URL or context
      const pathParts = window.location.pathname.split('/');
      const conversationId = pathParts[pathParts.length - 1];

      const { data, error } = await supabase.functions.invoke('create-memory-summary', {
        body: { 
          messageId, 
          conversationId 
        }
      });

      if (error) throw error;
      
      setRemembered(true);
      setMemorySummary(data.summary);
      toast.success("Saved to memory ✓");
    } catch (error) {
      console.error('Error remembering message:', error);
      toast.error("Couldn't create summary, try again?");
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

      // Decode HTML entities that may be in the content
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

      // Replace problematic Unicode chars that cause jsPDF letter-spacing issues
      const sanitizeForPdf = (text: string): string => {
        const normalized = text
          .replace(/\u2014/g, "--")   // em-dash
          .replace(/\u2013/g, "-")    // en-dash
          .replace(/\u2026/g, "...")   // ellipsis
          .replace(/\u2018/g, "'")    // left single quote
          .replace(/\u2019/g, "'")    // right single quote
          .replace(/\u201C/g, '"')    // left double quote
          .replace(/\u201D/g, '"');   // right double quote

        return Array.from(normalized).map((ch) => {
          const code = ch.charCodeAt(0);
          if (code <= 0x7F || (code >= 0xC0 && code <= 0xFF)) return ch;
          return "?";
        }).join("");
      };

      // Clean markdown from text for PDF rendering
      const cleanForPdf = (text: string): string => {
        const cleaned = text
          .replace(/\*\*(.*?)\*\*/g, "$1")
          .replace(/\*(.*?)\*/g, "$1")
          .replace(/`(.*?)`/g, "$1")
          .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
          .replace(/^[-*+]\s+/, "\u2022 ")
          .replace(/^\d+\.\s+/, (m) => m);
        return sanitizeForPdf(decodeEntities(cleaned));
      };

      // Header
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
          
          // Calculate row height based on wrapped text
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
          
          // Draw cell borders and text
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

        // Detect table separator lines (|---|---|)
        if (/^\|[\s\-:|]+\|$/.test(trimmed)) {
          inTable = true;
          continue; // Skip separator rows
        }

        // Detect table data rows (| cell | cell |)
        if (/^\|.*\|$/.test(trimmed)) {
          const cells = trimmed.split("|").slice(1, -1).map(c => c.trim());
          tableRows.push(cells);
          inTable = true;
          continue;
        }

        // If we were in a table and hit a non-table line, flush
        if (inTable) {
          flushTable();
        }

        if (!trimmed) {
          y += 3;
          continue;
        }

        // Skip horizontal rules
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
          fontSize = 12; isBold = true;
          displayText = trimmed.replace(/^###\s*/, "");
        } else if (trimmed.startsWith("## ")) {
          fontSize = 14; isBold = true;
          displayText = trimmed.replace(/^##\s*/, "");
        } else if (trimmed.startsWith("# ")) {
          fontSize = 16; isBold = true;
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
        y += (isBold ? 4 : 2);
      }

      // Flush any remaining table
      if (tableRows.length > 0) {
        flushTable();
      }

      doc.save(`revven-export-${Date.now()}.pdf`);
      toast.success("PDF downloaded!");
    } catch (err: any) {
      console.error('PDF export failed:', err);
      toast.error(err.message || 'Failed to export PDF');
    } finally {
      setExportingPdf(false);
    }
  };

  if (isStreaming && !content) {
    return null;
  }

  return (
    <div
      className={`group flex flex-col px-4 sm:px-6 py-3 sm:py-4 ${
        role === "user" ? "items-end" : "items-start"
      }`}
      onCopy={handleManualCopy}
    >
      {/* Timestamp - above bubble, shown on hover */}
      {timestamp && (
        <span className="text-xs text-muted-foreground opacity-0 group-hover:opacity-60 transition-opacity mb-1 px-1">
          {formatTimestamp(timestamp)}
        </span>
      )}

      {/* Message row with avatar and bubble */}
      <div className={`flex gap-0 sm:gap-3 w-full ${role === "user" ? "flex-row-reverse" : "flex-row"}`}>
        {/* Avatar */}
        {role === "user" ? (
          <Avatar className="h-9 w-9 flex-shrink-0 hidden sm:flex">
            {profile?.avatar_url && <AvatarImage src={profile.avatar_url} alt="You" />}
            <AvatarFallback className="bg-primary text-primary-foreground">
              {profile?.display_name?.[0]?.toUpperCase() || user?.email?.[0]?.toUpperCase() || "U"}
            </AvatarFallback>
          </Avatar>
        ) : (
          <Avatar className="h-9 w-9 flex-shrink-0 hidden sm:flex">
            <AvatarFallback className="bg-muted">R</AvatarFallback>
          </Avatar>
        )}

        {/* Message bubble */}
        <div className={`flex flex-col gap-1 min-w-0 ${role === "user" ? "max-w-[90%] sm:max-w-[80%]" : "max-w-[95%] sm:max-w-[90%]"}`}>
          <div className={`rounded-2xl px-4 py-3 w-auto max-w-full min-w-0 ${
            role === "user" 
              ? "bg-primary/10" 
              : "bg-muted/50"
          }`}>
            {role === "user" && images && images.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-3">
                {images.map((image, idx) => {
                  const src = image.base64 || image.url;
                  if (!src) return null;
                  return (
                    <div key={idx} className="relative min-w-[80px] min-h-[80px]">
                      <img 
                        src={src} 
                        alt={image.name}
                        className="max-w-[180px] max-h-[180px] object-cover rounded-lg border border-border/50 cursor-pointer hover:opacity-90 transition-opacity"
                        loading="eager"
                        onClick={() => window.open(image.url || image.base64, '_blank')}
                      />
                    </div>
                  );
                })}
              </div>
            )}
            {role === "user" && attachments && attachments.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-3">
                {attachments.map((file, idx) => (
                  <div key={idx} className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-background/60 border border-border/50 text-xs max-w-[220px]">
                    <FileText className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                    <span className="text-foreground/80 truncate">{file.name}</span>
                  </div>
                ))}
              </div>
            )}
            
            <div className="max-w-full text-foreground text-sm sm:text-base overflow-x-auto [overflow-wrap:anywhere] select-text cursor-text">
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
                <p className="whitespace-pre-wrap m-0 leading-6 sm:leading-7 text-foreground">{content}</p>
              )}
            </div>

            {isStreaming && isAnimationIdle && (
              <div className="flex items-center gap-1.5 pt-2">
                <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground/50 animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground/50 animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground/50 animate-bounce" style={{ animationDelay: '300ms' }} />
                <span className="text-xs text-muted-foreground/60 ml-1.5">
                  {streamingMeta?.isAutoRetrying
                    ? `Reconnecting... (${streamingMeta.retryCount}/${streamingMeta.maxRetries})`
                    : streamingMeta?.elapsedSeconds && streamingMeta.elapsedSeconds >= 30
                      ? `Still working... ${formatElapsed(streamingMeta.elapsedSeconds)}`
                      : 'Revven is thinking...'}
                </span>
              </div>
            )}

            {canExportPdf && !isStreaming && (
              <button
                onClick={handleExportPdf}
                disabled={exportingPdf}
                className="flex items-center gap-1.5 mt-3 pt-2 border-t border-border/30 text-xs text-muted-foreground hover:text-foreground transition-colors w-fit"
              >
                {exportingPdf ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileDown className="h-3.5 w-3.5" />
                )}
                {exportingPdf ? 'Generating PDF...' : 'Download as PDF'}
              </button>
            )}
          </div>

          <div className={`flex items-center gap-0.5 transition-opacity ${
            isStreaming ? 'opacity-100' : 'md:opacity-0 md:group-hover:opacity-100'
          } ${
            role === "user" ? "justify-end" : "justify-start"
          }`}>
            {isStreaming && onStopGenerating ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={onStopGenerating}
                className="h-7 px-2 text-xs gap-1 text-muted-foreground hover:text-destructive"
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
                title={rememberCooldown ? "Saving message..." : (memorySummary ? `Summary: ${memorySummary}` : (remembered ? "Remove from memory" : "Remember this"))}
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
      {/* Formatted Text Editor Modal */}
      <FormattedTextEditor
        open={showEditor}
        onOpenChange={setShowEditor}
        content={content}
      />
    </div>
  );
};