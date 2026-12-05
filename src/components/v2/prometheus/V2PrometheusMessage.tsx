import { memo } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import { Check, Copy, Save } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * v2 port of the Prometheus chat bubble.
 *
 * v1 source: the inline message renderer in src/pages/PrometheusChat.tsx
 * (v1 route "/prometheus"), which uses react-markdown + remark-gfm +
 * remark-breaks with a set of hand-styled markdown components, and — for
 * assistant messages — a footer with Copy and "Save to My Prompts" actions.
 *
 * This is a tokenized restyle only: same markdown plugins and the same element
 * structure/component map as v1, but every color is a v2 semantic token (no raw
 * color utilities). User bubbles keep v1's right-aligned primary styling;
 * assistant bubbles keep v1's card styling and the Copy/Save footer.
 */

const markdownComponents: Components = {
  p: ({ children }) => <p className="mb-5 leading-7">{children}</p>,
  h1: ({ children }) => (
    <h1 className="mb-5 mt-10 border-b border-border pb-3 text-2xl font-bold">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="mb-4 mt-10 text-xl font-semibold text-primary">{children}</h2>
  ),
  h3: ({ children }) => (
    <h3 className="mb-3 mt-8 text-lg font-semibold">{children}</h3>
  ),
  h4: ({ children }) => (
    <h4 className="mb-2 mt-6 text-base font-semibold">{children}</h4>
  ),
  ul: ({ children }) => (
    <ul className="my-5 ml-6 list-disc space-y-2">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="my-5 ml-6 list-decimal space-y-2">{children}</ol>
  ),
  li: ({ children }) => <li className="leading-7">{children}</li>,
  strong: ({ children }) => <strong className="font-bold">{children}</strong>,
  em: ({ children }) => <em className="italic text-muted-foreground">{children}</em>,
  blockquote: ({ children }) => (
    <blockquote className="my-6 border-l-4 border-primary py-1 pl-5 italic">
      {children}
    </blockquote>
  ),
  code: ({ className, children }) => {
    const isBlock = className?.includes("language-");
    if (isBlock) {
      return <code className="font-mono text-sm">{children}</code>;
    }
    return (
      <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-sm text-primary">
        {children}
      </code>
    );
  },
  pre: ({ children }) => (
    <pre className="my-6 overflow-x-auto rounded-lg border border-border bg-muted p-4">
      {children}
    </pre>
  ),
  hr: () => <hr className="my-8 border-border" />,
  a: ({ href, children }) => (
    <a
      href={href}
      className="text-primary underline hover:text-primary/80"
      target="_blank"
      rel="noopener noreferrer"
    >
      {children}
    </a>
  ),
};

interface V2PrometheusMessageProps {
  role: "user" | "assistant";
  content: string;
  index: number;
  copied: boolean;
  saved: boolean;
  onCopy: (content: string, index: number) => void;
  onSave: (content: string, index: number) => void;
}

export const V2PrometheusMessage = memo(function V2PrometheusMessage({
  role,
  content,
  index,
  copied,
  saved,
  onCopy,
  onSave,
}: V2PrometheusMessageProps) {
  const isUser = role === "user";

  return (
    <div className={cn("flex", isUser ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "min-w-0 overflow-hidden rounded-2xl px-4 py-3",
          isUser
            ? "max-w-[90%] bg-primary/10 sm:max-w-[80%]"
            : "max-w-[95%] bg-muted/50 sm:max-w-[90%]",
        )}
      >
        {isUser ? (
          <div className="whitespace-pre-wrap break-words">{content}</div>
        ) : (
          <>
            <ReactMarkdown
              remarkPlugins={[remarkGfm, remarkBreaks]}
              components={markdownComponents}
            >
              {content}
            </ReactMarkdown>
            <div className="mt-3 flex items-center gap-1 border-t border-border/40 pt-2">
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                onClick={() => onCopy(content, index)}
              >
                {copied ? (
                  <Check className="mr-1 h-3.5 w-3.5" aria-hidden />
                ) : (
                  <Copy className="mr-1 h-3.5 w-3.5" aria-hidden />
                )}
                {copied ? "Copied" : "Copy"}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                onClick={() => onSave(content, index)}
                disabled={saved}
              >
                {saved ? (
                  <Check className="mr-1 h-3.5 w-3.5" aria-hidden />
                ) : (
                  <Save className="mr-1 h-3.5 w-3.5" aria-hidden />
                )}
                {saved ? "Saved" : "Save to My Prompts"}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
});
