/**
 * @file Competitor Intelligence: renders a competitor email's body, HTML or text.
 * @layer feature:competitor-intelligence (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational, but SECURITY-CRITICAL: the html_body is competitor-controlled,
 * so it is ALWAYS sanitized with DOMPurify (allow-list of tags/attributes, no
 * data attributes) before dangerouslySetInnerHTML. When no HTML is present it
 * falls back to the plain-text body, rendered as text with whitespace preserved.
 */
import DOMPurify from "dompurify";
import { useState, type ReactElement } from "react";

/** Props for {@link EmailBodyView}. */
export interface EmailBodyViewProps {
  /** The competitor-controlled HTML body (sanitized before render). */
  readonly htmlBody: string | null;
  /** The plain-text fallback body. */
  readonly plainTextBody: string | null;
}

const ALLOWED_TAGS = [
  "p", "br", "strong", "em", "u", "a", "img", "div", "span",
  "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li",
  "table", "thead", "tbody", "tr", "td", "th",
];
const ALLOWED_ATTR = ["href", "src", "alt", "title", "class", "style", "target", "rel"];

/** Sanitizes competitor HTML with a strict allow-list. */
function sanitize(html: string): string {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOW_DATA_ATTR: false,
  });
}

/** Renders the email body with an HTML/Text view toggle. */
export function EmailBodyView({ htmlBody, plainTextBody }: EmailBodyViewProps): ReactElement {
  const hasHtml = htmlBody !== null && htmlBody !== "";
  const [view, setView] = useState<"html" | "text">(hasHtml ? "html" : "text");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2" role="tablist" aria-label="Email body view">
        {hasHtml ? (
          <button
            type="button"
            role="tab"
            aria-selected={view === "html"}
            onClick={() => {
              setView("html");
            }}
            className={`rounded-md border px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              view === "html" ? "bg-primary/10 text-primary" : "hover:bg-muted"
            }`}
          >
            HTML view
          </button>
        ) : null}
        <button
          type="button"
          role="tab"
          aria-selected={view === "text"}
          onClick={() => {
            setView("text");
          }}
          className={`rounded-md border px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            view === "text" ? "bg-primary/10 text-primary" : "hover:bg-muted"
          }`}
        >
          Text view
        </button>
      </div>

      {view === "html" && hasHtml ? (
        <div
          data-testid="email-html-body"
          className="max-h-[800px] min-h-[300px] overflow-y-auto rounded-lg border bg-card p-4 text-card-foreground"
          dangerouslySetInnerHTML={{ __html: sanitize(htmlBody) }}
        />
      ) : (
        <pre className="max-h-[800px] min-h-[300px] overflow-y-auto whitespace-pre-wrap rounded-lg border bg-muted p-4 font-mono text-sm text-card-foreground">
          {plainTextBody ?? "No email body available."}
        </pre>
      )}
    </div>
  );
}
