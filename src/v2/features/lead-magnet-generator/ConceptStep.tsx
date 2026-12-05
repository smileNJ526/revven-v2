/**
 * @file Concept step — presentational; pick/edit an AI-generated concept.
 * @layer feature:lead-magnet-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: renders the streamed strategy intro + idea cards, lets the
 * user pick and refine one, then choose to reuse its title or generate fresh
 * title options. Streaming + navigation flow up via callbacks.
 */
import type { ReactElement } from "react";
import type { RecommendationsResult } from "./api";

/** Props for {@link ConceptStep}. */
export interface ConceptStepProps {
  /** The streamed recommendations (intro + ideas). */
  result: RecommendationsResult;
  /** True while recommendations are streaming. */
  isStreaming: boolean;
  /** A generation error message, or null. */
  errorMessage: string | null;
  /** The chosen (and possibly edited) concept text. */
  selectedRecommendation: string;
  /** Selects an idea as the working concept. */
  onSelectRecommendation: (text: string) => void;
  /** Edits the working concept text. */
  onEditRecommendation: (text: string) => void;
  /** Regenerates the recommendation list. */
  onRegenerate: () => void;
  /** Reuses the concept's own title and advances. */
  onUseOriginalTitle: () => void;
  /** Generates fresh title options and advances. */
  onGenerateTitles: () => void;
  /** Returns to the business-info step. */
  onBack: () => void;
}

const CARD_CLASS = "flex flex-col gap-5 rounded-lg border bg-card p-6 text-card-foreground";

/** Renders the concept-selection step. */
export function ConceptStep({
  result,
  isStreaming,
  errorMessage,
  selectedRecommendation,
  onSelectRecommendation,
  onEditRecommendation,
  onRegenerate,
  onUseOriginalTitle,
  onGenerateTitles,
  onBack,
}: ConceptStepProps): ReactElement {
  const hasSelection = selectedRecommendation.trim() !== "";

  return (
    <section className={CARD_CLASS} aria-label="Choose a concept">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Choose your concept</h2>
          <p className="text-sm text-muted-foreground">
            Pick an AI-suggested idea, then refine it or pick a different one.
          </p>
        </div>
        <button
          type="button"
          onClick={onRegenerate}
          disabled={isStreaming}
          className="inline-flex items-center justify-center rounded-md border border-input bg-background px-3 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isStreaming ? "Generating…" : "Regenerate ideas"}
        </button>
      </div>

      {errorMessage !== null && (
        <p className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive" role="alert">
          {errorMessage}
        </p>
      )}

      {result.intro !== "" && (
        <p className="rounded-md bg-muted/50 p-3 text-sm text-muted-foreground">{result.intro}</p>
      )}

      {result.ideas.length === 0 && isStreaming && (
        <div className="flex items-center gap-3 text-sm text-muted-foreground" aria-live="polite">
          <span
            className="h-4 w-4 animate-spin rounded-full border-2 border-muted border-t-primary"
            aria-hidden="true"
          />
          Brainstorming lead magnet ideas…
        </div>
      )}

      {result.ideas.length > 0 && (
        <ul className="grid gap-3">
          {result.ideas.map((idea, index) => {
            const selected = idea === selectedRecommendation;
            return (
              <li key={index}>
                <button
                  type="button"
                  onClick={() => {
                    onSelectRecommendation(idea);
                  }}
                  className={`w-full whitespace-pre-line rounded-lg border p-4 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    selected ? "border-primary bg-primary/5" : "border-border hover:bg-muted"
                  }`}
                >
                  {idea}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {hasSelection && (
        <div>
          <label htmlFor="lm-concept" className="block text-sm font-medium text-foreground">
            Refine your concept
          </label>
          <textarea
            id="lm-concept"
            rows={4}
            value={selectedRecommendation}
            onChange={(event) => {
              onEditRecommendation(event.target.value);
            }}
            className="mt-1 block w-full resize-none rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="rounded-md border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Back
        </button>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onUseOriginalTitle}
            disabled={!hasSelection}
            className="rounded-md border border-input bg-background px-4 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
          >
            Use this title
          </button>
          <button
            type="button"
            onClick={onGenerateTitles}
            disabled={!hasSelection}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
          >
            Generate title options
          </button>
        </div>
      </div>
    </section>
  );
}
