/**
 * @file Coloring Book Generator cover step — generate/regenerate/skip the cover.
 * @layer feature:coloring-book-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: renders whichever cover state it is handed (generating /
 * error / ready / empty) and delegates every side effect to the page. The page
 * auto-triggers the first generation on entry; here the user can refine with
 * directions, regenerate, continue, or skip — so the cover is never a dead end.
 */
import { useState, type ReactElement } from "react";
import { ArrowPathIcon } from "@heroicons/react/24/outline";
import { CARD_CLASS, FIELD_CLASS, LABEL_CLASS, PRIMARY_BUTTON, SECONDARY_BUTTON } from "./styles";

/** Props for {@link CoverStep}. */
export interface CoverStepProps {
  /** Current cover image URL, if one exists. */
  coverUrl: string | undefined;
  /** True while a cover is being generated. */
  isGenerating: boolean;
  /** The last generation error, if any. */
  error: Error | null;
  /** Generate (or regenerate) with optional extra art direction. */
  onGenerate: (customDirections: string) => void;
  /** Advance to page generation. */
  onContinue: () => void;
  /** Continue without a cover. */
  onSkip: () => void;
  /** Return to setup. */
  onBack: () => void;
}

/** Cover generation panel. */
export function CoverStep({
  coverUrl,
  isGenerating,
  error,
  onGenerate,
  onContinue,
  onSkip,
  onBack,
}: CoverStepProps): ReactElement {
  const [directions, setDirections] = useState("");
  const hasCover = coverUrl !== undefined && coverUrl !== "";

  return (
    <section className="flex flex-col gap-6" aria-label="Book cover">
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div
          className="flex aspect-[3/4] items-center justify-center overflow-hidden rounded-lg border bg-muted"
          aria-live="polite"
        >
          {isGenerating ? (
            <div className="flex flex-col items-center gap-3 text-muted-foreground">
              <ArrowPathIcon className="h-8 w-8 animate-spin" />
              <p className="text-sm">Designing your cover…</p>
            </div>
          ) : hasCover ? (
            <img
              src={coverUrl}
              alt="Generated book cover"
              className="h-full w-full object-contain"
            />
          ) : (
            <p className="px-6 text-center text-sm text-muted-foreground">
              Your cover will appear here.
            </p>
          )}
        </div>

        <div className={`${CARD_CLASS} flex flex-col gap-4`}>
          <div>
            <h2 className="text-base font-semibold">Cover art</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              We generate a cover from your title and theme. Add directions to refine it.
            </p>
          </div>

          <div>
            <label htmlFor="cb-directions" className={LABEL_CLASS}>
              Art direction{" "}
              <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <textarea
              id="cb-directions"
              rows={4}
              value={directions}
              onChange={(event) => {
                setDirections(event.target.value);
              }}
              placeholder="Describe colors, mood, or specific imagery for the cover."
              className={`${FIELD_CLASS} resize-none`}
            />
          </div>

          {error !== null ? (
            <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error.message}
            </p>
          ) : null}

          <button
            type="button"
            onClick={() => {
              onGenerate(directions.trim());
            }}
            disabled={isGenerating}
            className={SECONDARY_BUTTON}
          >
            <ArrowPathIcon className="h-4 w-4" />
            {hasCover ? "Regenerate cover" : "Generate cover"}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={onBack} className={SECONDARY_BUTTON}>
          Back
        </button>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onSkip}
            className="text-sm font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
          >
            Skip cover
          </button>
          <button
            type="button"
            onClick={onContinue}
            disabled={isGenerating}
            className={PRIMARY_BUTTON}
          >
            Continue to pages
          </button>
        </div>
      </div>
    </section>
  );
}
