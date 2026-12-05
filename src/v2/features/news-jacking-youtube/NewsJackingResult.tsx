/**
 * @file News-Jacking YouTube result — presentational result/loading/empty panel.
 * @layer feature:news-jacking-youtube (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it renders whatever state it is handed (loading / empty /
 * result) and delegates the copy side effect to the page via `onCopy`. The page
 * owns error presentation and only ever passes a result on success.
 */
import type { ReactElement } from "react";
import type { GeneratedScript } from "./api";

/** Props for {@link NewsJackingResult}. */
export interface NewsJackingResultProps {
  /** True while a generation request is in flight. */
  isPending: boolean;
  /** The generated script, or null before the first successful run. */
  result: GeneratedScript | null;
  /** Called when the user asks to copy the current script text. */
  onCopy: () => void;
}

function TagList({ label, items }: { label: string; items: readonly string[] }): ReactElement | null {
  if (items.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold text-foreground">{label}</h3>
      <ul className="flex flex-wrap gap-2" aria-label={label}>
        {items.map((item, index) => (
          <li
            key={`${item}-${index.toString()}`}
            className="rounded-md border px-2 py-1 text-xs text-muted-foreground"
          >
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Renders the generated script, plus loading and empty placeholders. */
export function NewsJackingResult({ isPending, result, onCopy }: NewsJackingResultProps): ReactElement {
  return (
    <div className="flex flex-col gap-2 rounded-lg border bg-card p-6 text-card-foreground">
      <h2 className="text-base font-semibold">Result</h2>
      <p className="text-sm text-muted-foreground">Your generated YouTube script.</p>
      <div className="mt-2">
        {isPending ? (
          <div
            className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-border bg-muted/30 text-muted-foreground"
            data-testid="news-jacking-loading"
          >
            <span className="text-sm">Crafting your script…</span>
          </div>
        ) : result === null ? (
          <div className="flex min-h-64 flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-muted/30 px-4 text-center text-muted-foreground">
            <span className="text-sm">Your script will appear here.</span>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-lg border bg-background p-4 font-mono text-sm text-foreground">
              {result.script}
            </pre>
            <button
              type="button"
              onClick={onCopy}
              className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Copy script
            </button>
            <TagList label="Hooks" items={result.hooks} />
            <TagList label="Thumbnail ideas" items={result.thumbnails} />
            <TagList label="SEO tags" items={result.tags} />
          </div>
        )}
      </div>
    </div>
  );
}
