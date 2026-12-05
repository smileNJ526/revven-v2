/**
 * @file Ebook title step — presentational; pick or write the book title.
 * @layer feature:ebook-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: renders AI suggestions (fetched by the page) and a custom
 * title field; selection and navigation flow up via callbacks.
 */
import type { ReactElement } from "react";
import type { TitleSuggestion } from "./api";

/** Props for {@link TitleStep}. */
export interface TitleStepProps {
  /** The currently chosen title. */
  title: string;
  /** AI title suggestions (empty until generated). */
  suggestions: readonly TitleSuggestion[];
  /** True while suggestions are being generated. */
  isGenerating: boolean;
  /** Requests a fresh batch of suggestions. */
  onGenerate: () => void;
  /** Sets the chosen title. */
  onTitleChange: (title: string) => void;
  /** Advances to the cover step. */
  onNext: () => void;
  /** Returns to the brief. */
  onBack: () => void;
}

const CARD_CLASS = "flex flex-col gap-5 rounded-lg border bg-card p-6 text-card-foreground";

/** Renders the title-selection step. */
export function TitleStep({
  title,
  suggestions,
  isGenerating,
  onGenerate,
  onTitleChange,
  onNext,
  onBack,
}: TitleStepProps): ReactElement {
  return (
    <section className={CARD_CLASS} aria-label="Choose a title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Choose your title</h2>
          <p className="text-sm text-muted-foreground">
            Generate ideas, then pick one or write your own.
          </p>
        </div>
        <button
          type="button"
          onClick={onGenerate}
          disabled={isGenerating}
          className="inline-flex items-center justify-center rounded-md border border-input bg-background px-3 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isGenerating ? "Generating…" : suggestions.length > 0 ? "Regenerate ideas" : "Generate ideas"}
        </button>
      </div>

      {suggestions.length > 0 && (
        <ul className="grid gap-3">
          {suggestions.map((suggestion) => {
            const selected = suggestion.title === title;
            return (
              <li key={suggestion.title}>
                <button
                  type="button"
                  onClick={() => {
                    onTitleChange(suggestion.title);
                  }}
                  className={`w-full rounded-lg border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    selected ? "border-primary bg-primary/5" : "border-border hover:bg-muted"
                  }`}
                >
                  <span className="block text-base font-semibold">{suggestion.title}</span>
                  {suggestion.rationale !== "" && (
                    <span className="mt-1 block text-sm text-muted-foreground">
                      {suggestion.rationale}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div>
        <label htmlFor="eb-title" className="block text-sm font-medium text-foreground">
          Your title
        </label>
        <input
          id="eb-title"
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
          disabled={title.trim() === ""}
          className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
        >
          Continue to cover
        </button>
      </div>
    </section>
  );
}
