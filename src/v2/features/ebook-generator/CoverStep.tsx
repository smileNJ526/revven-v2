/**
 * @file Ebook cover step — presentational; generate or skip a book cover.
 * @layer feature:ebook-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: previews the current cover and captures optional style hints;
 * the page performs the generation and stores the resulting URL.
 */
import { useState, type ReactElement } from "react";

/** Props for {@link CoverStep}. */
export interface CoverStepProps {
  /** The current cover URL, or null. */
  coverUrl: string | null;
  /** True while a cover is generating. */
  isGenerating: boolean;
  /** Requests a cover using the given free-text style details. */
  onGenerate: (details: string) => void;
  /** Advances to the table-of-contents step. */
  onNext: () => void;
  /** Returns to the title step. */
  onBack: () => void;
}

const CARD_CLASS = "flex flex-col gap-5 rounded-lg border bg-card p-6 text-card-foreground";

/** Renders the cover-generation step. */
export function CoverStep({
  coverUrl,
  isGenerating,
  onGenerate,
  onNext,
  onBack,
}: CoverStepProps): ReactElement {
  const [details, setDetails] = useState("");
  const hasCover = coverUrl !== null && coverUrl !== "";

  return (
    <section className={CARD_CLASS} aria-label="Generate a cover">
      <div>
        <h2 className="text-lg font-semibold">Design your cover</h2>
        <p className="text-sm text-muted-foreground">
          Generate an AI cover now, or skip and add one later.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="flex items-center justify-center rounded-lg border border-dashed bg-muted/40 p-4">
          {hasCover ? (
            <img
              src={coverUrl}
              alt="Generated book cover"
              className="max-h-80 w-auto rounded-md shadow-md"
            />
          ) : (
            <p className="py-16 text-center text-sm text-muted-foreground">
              No cover yet. Generate one to preview it here.
            </p>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <div>
            <label htmlFor="eb-cover-details" className="block text-sm font-medium text-foreground">
              Style details (optional)
            </label>
            <textarea
              id="eb-cover-details"
              rows={4}
              value={details}
              onChange={(event) => {
                setDetails(event.target.value);
              }}
              placeholder="e.g. minimalist, warm tones, bold serif title, abstract shapes…"
              className="mt-1 block w-full resize-none rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              onGenerate(details);
            }}
            disabled={isGenerating}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isGenerating ? "Generating cover…" : hasCover ? "Regenerate cover" : "Generate cover"}
          </button>
        </div>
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
          className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {hasCover ? "Continue to contents" : "Skip for now"}
        </button>
      </div>
    </section>
  );
}
