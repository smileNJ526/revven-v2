/**
 * @file Coloring Book Generator page-generation step (automatic + page-by-page).
 * @layer feature:coloring-book-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: the page owns the generation loop and streams progress/pages
 * back down. Automatic mode shows one Generate/Resume button plus live progress;
 * page-by-page mode walks the user through each page with a prompt or a photo.
 */
import { useState, type ReactElement } from "react";
import { ArrowPathIcon } from "@heroicons/react/24/outline";
import { CARD_CLASS, FIELD_CLASS, LABEL_CLASS, PRIMARY_BUTTON, SECONDARY_BUTTON } from "./styles";
import type { ColoringPage, GenerationMode } from "./types";

/** Progress of an in-flight automatic run. */
export interface GenerationProgress {
  readonly current: number;
  readonly total: number;
}

/** Props for {@link GenerateStep}. */
export interface GenerateStepProps {
  mode: GenerationMode;
  numPages: number;
  pages: readonly ColoringPage[];
  /** True while an automatic run is streaming. */
  isRunning: boolean;
  /** Live progress during an automatic run, else null. */
  progress: GenerationProgress | null;
  /** The last generation error, if any. */
  error: Error | null;
  /** Start (or resume) automatic generation of the remaining pages. */
  onGenerateAll: () => void;
  /** Page number currently being generated in page-by-page mode, else null. */
  generatingPageNumber: number | null;
  /** Generate a single page from a prompt and/or an uploaded photo. */
  onGeneratePage: (input: {
    pageNumber: number;
    description: string;
    file: File | null;
  }) => void;
  /** Advance to preview. */
  onContinue: () => void;
  /** Return to the cover step. */
  onBack: () => void;
}

/** Thumbnail strip of already-generated pages. */
function PageThumbnails({ pages }: { pages: readonly ColoringPage[] }): ReactElement | null {
  if (pages.length === 0) {
    return null;
  }
  return (
    <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
      {pages.map((page) => (
        <div
          key={page.pageNumber}
          className="relative overflow-hidden rounded-md border bg-background"
        >
          <img
            src={page.imageUrl}
            alt={`Page ${page.pageNumber.toString()}`}
            className="aspect-[3/4] w-full object-cover"
          />
          <span className="absolute left-1 top-1 rounded bg-background/85 px-1.5 py-0.5 text-[10px] font-semibold text-foreground">
            {page.pageNumber}
          </span>
        </div>
      ))}
    </div>
  );
}

/** Automatic mode: one action plus streaming progress. */
function AutomaticPanel(props: GenerateStepProps): ReactElement {
  const { numPages, pages, isRunning, progress, error, onGenerateAll } = props;
  const done = pages.length;
  const complete = done >= numPages;
  const percent = progress !== null && progress.total > 0
    ? Math.min(100, Math.round((progress.current / progress.total) * 100))
    : 0;

  const label = done === 0 ? `Generate ${numPages.toString()} pages` : `Resume generation (${done.toString()}/${numPages.toString()})`;

  return (
    <div className={`${CARD_CLASS} flex flex-col gap-5`}>
      <div>
        <h2 className="text-base font-semibold">Generate your pages</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          We&apos;ll create every page from your theme. Any uploaded photos become the first pages.
        </p>
      </div>

      {progress !== null ? (
        <div className="flex flex-col gap-2" aria-live="polite">
          <div className="flex items-center justify-between text-sm text-foreground">
            <span>
              Generating page {progress.current} of {progress.total}…
            </span>
            <span className="text-muted-foreground">{percent}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${percent.toString()}%` }}
            />
          </div>
        </div>
      ) : null}

      {error !== null ? (
        <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error.message}
        </p>
      ) : null}

      <PageThumbnails pages={pages} />

      {!complete ? (
        <button
          type="button"
          onClick={onGenerateAll}
          disabled={isRunning}
          className={PRIMARY_BUTTON}
        >
          {isRunning ? (
            <>
              <ArrowPathIcon className="h-4 w-4 animate-spin" />
              Generating…
            </>
          ) : (
            label
          )}
        </button>
      ) : (
        <p className="rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-sm text-foreground">
          All {numPages} pages are ready. Continue to preview and fine-tune them.
        </p>
      )}
    </div>
  );
}

/** Page-by-page mode: craft each page individually. */
function PageByPagePanel(props: GenerateStepProps): ReactElement {
  const { numPages, pages, generatingPageNumber, onGeneratePage } = props;
  const [currentPage, setCurrentPage] = useState(1);
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const existing = pages.find((page) => page.pageNumber === currentPage);
  const isGenerating = generatingPageNumber === currentPage;
  const canGenerate = (description.trim() !== "" || file !== null) && !isGenerating;

  function reset(): void {
    setDescription("");
    setFile(null);
  }

  function goTo(page: number): void {
    setCurrentPage(page);
    reset();
  }

  return (
    <div className={`${CARD_CLASS} flex flex-col gap-5`}>
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold">
            Page {currentPage} of {numPages}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {pages.length} of {numPages} pages created so far.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              goTo(Math.max(1, currentPage - 1));
            }}
            disabled={currentPage <= 1}
            className={SECONDARY_BUTTON}
          >
            Prev
          </button>
          <button
            type="button"
            onClick={() => {
              goTo(Math.min(numPages, currentPage + 1));
            }}
            disabled={currentPage >= numPages}
            className={SECONDARY_BUTTON}
          >
            Next
          </button>
        </div>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <div className="flex aspect-[3/4] items-center justify-center overflow-hidden rounded-lg border bg-muted">
          {isGenerating ? (
            <div className="flex flex-col items-center gap-3 text-muted-foreground">
              <ArrowPathIcon className="h-8 w-8 animate-spin" />
              <p className="text-sm">Creating page {currentPage}…</p>
            </div>
          ) : existing !== undefined ? (
            <img
              src={existing.imageUrl}
              alt={`Page ${currentPage.toString()}`}
              className="h-full w-full object-contain"
            />
          ) : (
            <p className="px-6 text-center text-sm text-muted-foreground">
              Describe this page or upload a photo, then generate it.
            </p>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <div>
            <label htmlFor="cb-page-desc" className={LABEL_CLASS}>
              Page description
            </label>
            <textarea
              id="cb-page-desc"
              rows={4}
              value={description}
              onChange={(event) => {
                setDescription(event.target.value);
              }}
              placeholder="e.g. A friendly dragon reading a book under a tree"
              className={`${FIELD_CLASS} resize-none`}
            />
          </div>
          <div>
            <label htmlFor="cb-page-photo" className={LABEL_CLASS}>
              Or upload a photo
            </label>
            <input
              id="cb-page-photo"
              type="file"
              accept="image/*"
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null);
              }}
              className="mt-1 block w-full text-sm text-muted-foreground file:mr-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-2 file:text-sm file:font-semibold file:text-primary-foreground hover:file:bg-primary/90"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              onGeneratePage({ pageNumber: currentPage, description: description.trim(), file });
              reset();
            }}
            disabled={!canGenerate}
            className={PRIMARY_BUTTON}
          >
            {isGenerating
              ? "Generating…"
              : existing !== undefined
                ? "Regenerate this page"
                : "Generate this page"}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Page-generation step; switches on the chosen mode. */
export function GenerateStep(props: GenerateStepProps): ReactElement {
  const { mode, pages, isRunning, generatingPageNumber, onContinue, onBack } = props;
  // Lock navigation while any generation is in flight so the page-owned loop
  // can't keep mutating project state (and autosaving) after the user leaves.
  const busy = isRunning || generatingPageNumber !== null;

  return (
    <section className="flex flex-col gap-6" aria-label="Generate pages">
      {mode === "automatic" ? <AutomaticPanel {...props} /> : <PageByPagePanel {...props} />}

      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={onBack} disabled={busy} className={SECONDARY_BUTTON}>
          Back
        </button>
        <button
          type="button"
          onClick={onContinue}
          disabled={busy || pages.length === 0}
          className={PRIMARY_BUTTON}
        >
          Continue to preview
        </button>
      </div>
    </section>
  );
}
