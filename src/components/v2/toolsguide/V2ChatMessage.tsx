import { memo } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import rehypeRaw from "rehype-raw";
import { Link } from "react-router";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

/**
 * v2 port of the assistant/user chat bubble used by the Tools Guide.
 *
 * v1 source: src/components/chat/ChatMessage.tsx (via src/pages/ToolsHelper.tsx).
 * v1 renders markdown with react-markdown + remark-gfm/remark-breaks + rehype-raw
 * and a set of hand-styled markdown components. This is a tokenized restyle:
 * same plugins + same element structure, but every color is a v2 semantic
 * token (no raw color utilities). The full v1 ChatMessage carries chat-only
 * behavior (remember/PDF/streaming typewriter) that the Tools Guide never
 * exercised, so only the rendering path used here is ported.
 *
 * Tool links inside assistant responses: v1 rendered plain markdown links via
 * `a`. Assistant answers reference in-app tools by path (e.g. "/tools"). To
 * keep /v2 links from dead-ending, internal-looking hrefs are rewritten to
 * their v2 equivalents and rendered as client-side <Link>s; external hrefs
 * open in a new tab exactly as v1 did.
 */

// Map v1 in-app paths that may appear in assistant responses to /v2 routes.
// Every value here is a STATIC route verified to exist in src/App.tsx, so a
// rewritten link always resolves. Anything not listed keeps its working v1
// path (see resolveInternalHref) so links never dead-end.
//
// IMPORTANT: `/v2/tools/:id` is a DB-id-based generic route, but a set of
// first-class `/v2/tools/<slug>` static pages now exist (verified in App.tsx)
// and are mapped 1:1 below. Legacy `/tools/<slug>` detail links WITHOUT a
// matching static v2 page still fall through to the v1 path (see
// resolveInternalHref) so they never dead-end.
const V2_PATH_MAP: Record<string, string> = {
  "/tools": "/v2/tools",
  "/creator": "/v2/creator",
  "/clones": "/v2/clones",
  "/knowledge-bases": "/v2/knowledge-bases",
  "/brand-voice-selection": "/v2/brand-voice-selection",
  "/brand-voice-creator": "/v2/brand-voice-creator",
  "/workspaces": "/v2/workspaces",
  "/my-emails": "/v2/my-emails",
  "/competitor-intelligence": "/v2/competitor-intelligence",
  "/lead": "/v2/lead",
  "/app-designer": "/v2/app-designer",
  "/content-calendar": "/v2/content-calendar",
  "/landing-page-studio": "/v2/landing-page-studio",
  "/coloring-book-generator": "/v2/coloring-book-generator",
  "/book-cover-generator": "/v2/book-cover-generator",
  "/ebook-generator": "/v2/ebook-generator",
  "/suno-studio": "/v2/suno-studio",
  "/avatar-video": "/v2/avatar-video",
  "/morph-me": "/v2/morph-me",
  "/infographic-generator": "/v2/infographic-generator",
  // Presentation Pal / Gamma lives at /v2/gamma in v2.
  "/tools/gamma": "/v2/gamma",
  // First-class /v2/tools/<slug> pages now shipped (verified in App.tsx).
  "/tools/persona-generator": "/v2/tools/persona-generator",
  "/tools/email-generator": "/v2/tools/email-generator",
  "/tools/newsletter-generator": "/v2/tools/newsletter-generator",
  "/tools/vsl-generator": "/v2/tools/vsl-generator",
  "/tools/transcription": "/v2/tools/transcription",
  "/tools/web-scraper": "/v2/tools/web-scraper",
  "/tools/funnel-blueprint": "/v2/tools/funnel-blueprint",
  "/tools/news-jacking-youtube": "/v2/tools/news-jacking-youtube",
  "/tools/hooks-on-tap": "/v2/tools/hooks-on-tap",
  "/tools/perfect-hire": "/v2/tools/perfect-hire",
  "/tools/logo-generator": "/v2/tools/logo-generator",
  "/tools/vector-generator": "/v2/tools/vector-generator",
  "/tools/brand-kit": "/v2/tools/brand-kit",
  // AI Chat is ported to /v2/chat (see src/pages/V2Chat.tsx).
  "/chat": "/v2/chat",
  // Prompter (main prompt dashboard) is ported to /v2/prompter
  // (see src/pages/V2Prompter.tsx). v1 route was /dashboard.
  "/dashboard": "/v2/prompter",
};

function resolveInternalHref(href: string): string {
  if (V2_PATH_MAP[href]) return V2_PATH_MAP[href];
  // No verified /v2 route mirrors this v1 path yet — keep the working v1 link
  // so it never dead-ends. Known /tools/<slug> pages without a v2 page today
  // include: /tools/gamma is mapped above; remaining detail links resolved via
  // the DB-id /v2/tools/:id route are intentionally NOT rewritten here.
  // Add an entry to V2_PATH_MAP above once a matching /v2 route exists.
  return href;
}

const markdownComponents: Components = {
  p: ({ children }) => (
    <p className="mb-4 leading-6 last:mb-0 sm:leading-7">{children}</p>
  ),
  h1: ({ children }) => (
    <h1 className="mb-4 mt-8 text-2xl font-bold first:mt-0">{children}</h1>
  ),
  h2: ({ children }) => (
    <h2 className="mb-3 mt-7 text-xl font-semibold first:mt-0">{children}</h2>
  ),
  h3: ({ children }) => (
    <h3 className="mb-3 mt-6 text-lg font-semibold first:mt-0">{children}</h3>
  ),
  h4: ({ children }) => (
    <h4 className="mb-2 mt-5 text-base font-semibold first:mt-0">{children}</h4>
  ),
  ul: ({ children }) => (
    <ul className="my-4 ml-6 list-disc space-y-2">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="my-4 ml-6 list-decimal space-y-2">{children}</ol>
  ),
  li: ({ children }) => (
    <li className="pl-1 leading-6 sm:leading-7">{children}</li>
  ),
  blockquote: ({ children }) => (
    <blockquote className="my-4 border-l-4 border-primary/50 pl-4 italic text-muted-foreground">
      {children}
    </blockquote>
  ),
  code: ({ className, children, ...props }) => {
    const isInline = !className;
    if (isInline) {
      return (
        <code
          className="rounded bg-muted/60 px-1.5 py-0.5 font-mono text-sm text-primary"
          {...props}
        >
          {children}
        </code>
      );
    }
    return (
      <code className={className} {...props}>
        {children}
      </code>
    );
  },
  pre: ({ children }) => (
    <pre className="my-5 overflow-x-auto rounded-lg border border-border bg-muted p-4 text-sm">
      {children}
    </pre>
  ),
  hr: () => <hr className="my-6 border-border" />,
  a: ({ href, children }) => {
    const target = href ?? "";
    const isInternal = target.startsWith("/");
    if (isInternal) {
      return (
        <Link
          to={resolveInternalHref(target)}
          className="break-all text-primary underline hover:no-underline"
        >
          {children}
        </Link>
      );
    }
    return (
      <a
        href={target}
        className="break-all text-primary underline hover:no-underline"
        target="_blank"
        rel="noopener noreferrer"
      >
        {children}
      </a>
    );
  },
  strong: ({ children }) => (
    <strong className="font-semibold text-foreground">{children}</strong>
  ),
  em: ({ children }) => <em className="italic">{children}</em>,
  table: ({ children }) => (
    <div className="my-5 overflow-x-auto">
      <table className="w-full border-collapse border border-border">
        {children}
      </table>
    </div>
  ),
  thead: ({ children }) => <thead className="bg-muted/50">{children}</thead>,
  th: ({ children }) => (
    <th className="border border-border px-4 py-2 text-left font-semibold">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="border border-border px-4 py-2">{children}</td>
  ),
};

interface V2ChatMessageProps {
  role: "user" | "assistant";
  content: string;
}

export const V2ChatMessage = memo(function V2ChatMessage({
  role,
  content,
}: V2ChatMessageProps) {
  const isUser = role === "user";

  return (
    <div
      className={cn(
        "group flex gap-3 px-4 py-4 sm:px-6",
        isUser ? "flex-row-reverse" : "flex-row",
      )}
    >
      <Avatar className="hidden h-9 w-9 flex-shrink-0 sm:flex">
        <AvatarFallback
          className={cn(
            isUser
              ? "bg-primary text-primary-foreground"
              : "bg-muted text-foreground",
          )}
        >
          {isUser ? "U" : "R"}
        </AvatarFallback>
      </Avatar>

      <div
        className={cn(
          "flex min-w-0 flex-col gap-1",
          isUser ? "max-w-[90%] sm:max-w-[80%]" : "max-w-[95%] sm:max-w-[90%]",
        )}
      >
        <div
          className={cn(
            "w-auto min-w-0 max-w-full rounded-2xl px-4 py-3",
            isUser ? "bg-primary/10" : "bg-muted/50",
          )}
        >
          <div className="max-w-full overflow-x-auto text-sm text-foreground [overflow-wrap:anywhere] sm:text-base">
            {isUser ? (
              <p className="whitespace-pre-wrap leading-6 sm:leading-7">
                {content}
              </p>
            ) : (
              <ReactMarkdown
                remarkPlugins={[remarkGfm, remarkBreaks]}
                rehypePlugins={[rehypeRaw]}
                components={markdownComponents}
              >
                {content}
              </ReactMarkdown>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});
