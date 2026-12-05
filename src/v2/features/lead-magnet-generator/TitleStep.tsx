/**
 * @file Title step — presentational; pick or write the lead-magnet title.
 * @layer feature:lead-magnet-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: renders the streamed title options (fetched by the page) and
 * a custom title field; selection, regeneration, and navigation flow up via
 * callbacks. Advancing kicks off content + cover generation on the page.
 */
import type { ReactElement } from "react";

/** Props for {@link TitleStep}. */
export interface TitleStepProps {
  /** AI-generated title options (empty until streamed). */
  titles: readonly string[];
  /** True while title options are streaming. */
  isStreaming: boolean;
  /** A generation error message, or null. */
  errorMessage: string | null;
  /** The currently chosen title. */
  title: string;
  /** True while content generation is in flight. */
  isGeneratingContent: boolean;
  /** Sets the chosen title. */
  onTitleChange: (title: string) => void;
  /** Regenerates the title options. */
  onRegenerate: () => void;
  /** Advances to content generation. */
  onNext: () => void;
  /** Returns to the concept step. */
  onBack: () => void;
}

const CARD_CLASS = "flex flex-col gap-5 rounded-lg border bg-card p-6 text-card-foreground";

/** Renders the title-selection step. */
export function TitleStep({
  titles,
  isStreaming,
  errorMessage,
  title,
  isGeneratingContent,
  onTitleChange,
  onRegenerate,
  onNext,
  onBack,
}: TitleStepProps): ReactElement {
  return (
    <section className={CARD_CLASS} aria-label="Choose a title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Choose your title</h2>
          <p className="text-sm text-muted-foreground">
            Pick a generated title or write your own.
          </p>
        </div>
        <button
          type="button"
          onClick={onRegenerate}
          disabled={isStreaming}
          className="inline-flex items-center justify-center rounded-md border border-input bg-background px-3 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isStreaming ? "Generating…" : titles.length > 0 ? "Regenerate titles" : "Generate titles"}
        </button>
      </div>

      {errorMessage !== null && (
        <p className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive" role="alert">
          {errorMessage}
        </p>
      )}

      {titles.length === 0 && isStreaming && (
        <div className="flex items-center gap-3 text-sm text-muted-foreground" aria-live="polite">
          <span
            className="h-4 w-4 animate-spin rounded-full border-2 border-muted border-t-primary"
            aria-hidden="true"
          />
          Writing title options…
        </div>
      )}

      {titles.length > 0 && (
        <ul className="grid gap-3">
          {titles.map((option, index) => {
            const selected = option === title;
            return (
              <li key={index}>
                <button
                  type="button"
                  onClick={() => {
                    onTitleChange(option);
                  }}
                  className={`w-full rounded-lg border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    selected ? "border-primary bg-primary/5" : "border-border hover:bg-muted"
                  }`}
                >
                  <span className="block text-base font-semibold">{option}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div>
        <label htmlFor="lm-title" className="block text-sm font-medium text-foreground">
          Your title
        </label>
        <input
          id="lm-title"
          value={title}
          onChange={(event) => {
            onTitleChange(event.target.value);
          }}
          placeholder="Type or refine your title…"
          className="mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      <div className="flex justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="rounded-md border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Back
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={title.trim() === "" || isGeneratingContent}
          className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isGeneratingContent ? "Generating…" : "Generate lead magnet"}
        </button>
      </div>
    </section>
  );
}
