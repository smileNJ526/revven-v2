/**
 * @file Persona Generator result — presentational result/loading/empty panel.
 * @layer feature:persona-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it renders whatever state it is handed (loading / empty /
 * result) and delegates copy + download side effects to the page. While a run is
 * in flight it shows per-persona progress; on success it renders the parsed
 * personas as markdown.
 */
import type { ReactElement } from "react";
import ReactMarkdown from "react-markdown";
import { PERSONA_COUNT, parsePersonas } from "./constants";

/** Props for {@link PersonaResult}. */
export interface PersonaResultProps {
  /** True while a generation run is in flight. */
  isPending: boolean;
  /** Combined markdown of every generated persona (empty before first run). */
  content: string;
  /** The 1-based persona currently being drafted (0 when idle). */
  currentPersona: number;
  /** Called with the full markdown when the user asks to copy all. */
  onCopyAll: () => void;
  /** Called when the user asks to download the markdown. */
  onDownload: () => void;
}

const MARKDOWN_COMPONENTS = {
  h1: ({ children }: { children?: React.ReactNode }): ReactElement => (
    <h1 className="mb-4 mt-6 border-b pb-2 text-xl font-bold tracking-tight text-foreground">
      {children}
    </h1>
  ),
  h2: ({ children }: { children?: React.ReactNode }): ReactElement => (
    <h2 className="mb-3 mt-5 text-lg font-semibold text-foreground">{children}</h2>
  ),
  h3: ({ children }: { children?: React.ReactNode }): ReactElement => (
    <h3 className="mb-2 mt-4 text-sm font-semibold uppercase tracking-wider text-foreground">
      {children}
    </h3>
  ),
  ul: ({ children }: { children?: React.ReactNode }): ReactElement => (
    <ul className="my-3 ml-5 list-disc space-y-1.5">{children}</ul>
  ),
  ol: ({ children }: { children?: React.ReactNode }): ReactElement => (
    <ol className="my-3 ml-5 list-decimal space-y-1.5">{children}</ol>
  ),
  li: ({ children }: { children?: React.ReactNode }): ReactElement => (
    <li className="pl-1 leading-relaxed">{children}</li>
  ),
  p: ({ children }: { children?: React.ReactNode }): ReactElement => (
    <p className="mb-3 leading-relaxed">{children}</p>
  ),
  strong: ({ children }: { children?: React.ReactNode }): ReactElement => (
    <strong className="font-semibold text-foreground">{children}</strong>
  ),
};

/** Renders the generated personas, plus loading and empty placeholders. */
export function PersonaResult({
  isPending,
  content,
  currentPersona,
  onCopyAll,
  onDownload,
}: PersonaResultProps): ReactElement {
  const personas = content === "" ? [] : parsePersonas(content);
  const hasContent = personas.length > 0;

  return (
    <div className="flex flex-col gap-4 rounded-lg border bg-card p-6 text-card-foreground">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Personas</h2>
          <p className="text-sm text-muted-foreground">Detailed buyer personas from your brief.</p>
        </div>
        {!isPending && hasContent && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCopyAll}
              className="inline-flex items-center justify-center rounded-md border border-input bg-background px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Copy all
            </button>
            <button
              type="button"
              onClick={onDownload}
              className="inline-flex items-center justify-center rounded-md border border-input bg-background px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Export .txt
            </button>
          </div>
        )}
      </div>

      {isPending && !hasContent ? (
        <div
          className="flex flex-col gap-3 rounded-lg border-2 border-dashed border-border bg-muted/30 p-6"
          data-testid="persona-loading"
        >
          <p className="text-sm text-muted-foreground">
            {currentPersona > 0
              ? `Drafting persona ${currentPersona.toString()} of ${PERSONA_COUNT.toString()}…`
              : "Analyzing your brief…"}
          </p>
          <div className="h-4 w-full animate-pulse rounded bg-muted" />
          <div className="h-4 w-[90%] animate-pulse rounded bg-muted" />
          <div className="h-4 w-[95%] animate-pulse rounded bg-muted" />
        </div>
      ) : !hasContent ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-muted/30 px-4 py-16 text-center text-muted-foreground">
          <span className="text-sm">Your generated personas will appear here.</span>
        </div>
      ) : (
        <ul className="flex flex-col gap-4" aria-label="Generated personas">
          {personas.map((persona, index) => (
            <li
              key={`${persona.name}-${index.toString()}`}
              className="overflow-hidden rounded-lg border bg-background"
            >
              <div className="flex items-center gap-3 border-b bg-muted/30 px-4 py-3">
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary"
                >
                  {(index + 1).toString()}
                </span>
                <h3 className="text-base font-semibold tracking-tight text-foreground">
                  {persona.name.replace(/### PERSONA \d+:/, "").replace(/\*/g, "").trim()}
                </h3>
              </div>
              <div className="p-4 text-sm text-muted-foreground">
                <ReactMarkdown components={MARKDOWN_COMPONENTS}>{persona.content}</ReactMarkdown>
              </div>
            </li>
          ))}
          {isPending && (
            <li
              className="flex items-center gap-2 rounded-lg border-2 border-dashed border-border bg-muted/30 px-4 py-4 text-sm text-muted-foreground"
              data-testid="persona-loading"
            >
              {currentPersona > 0
                ? `Drafting persona ${currentPersona.toString()} of ${PERSONA_COUNT.toString()}…`
                : "Working…"}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
