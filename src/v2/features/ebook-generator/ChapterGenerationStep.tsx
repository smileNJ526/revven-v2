/**
 * @file Live chapter-generation step — presentational; shows streaming progress.
 * @layer feature:ebook-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: renders the streaming state produced by useChapterStreaming
 * and delegates pause/resume/regenerate/continue to the page.
 */
import type { ReactElement } from "react";
import type { ApiError } from "@/v2/api/errors";
import type { ChapterContent, TocEntry } from "./api";

/** Props for {@link ChapterGenerationStep}. */
export interface ChapterGenerationStepProps {
  /** The table of contents being written. */
  toc: readonly TocEntry[];
  /** Chapters completed so far. */
  chapters: readonly ChapterContent[];
  /** Index of the chapter currently being written. */
  currentIndex: number;
  /** Live streamed content for the in-flight chapter. */
  streamingContent: string;
  /** True while a chapter is streaming. */
  isGenerating: boolean;
  /** True while paused. */
  isPaused: boolean;
  /** Current retry attempt (0 when none). */
  retryCount: number;
  /** The last unrecoverable error, or null. */
  error: ApiError | null;
  /** True once every chapter is written. */
  isComplete: boolean;
  /** Toggles pause/resume. */
  onTogglePause: () => void;
  /** Rewrites the most recent chapter. */
  onRegenerate: () => void;
  /** Advances to the manuscript review. */
  onContinue: () => void;
}

const CARD_CLASS = "flex flex-col gap-5 rounded-lg border bg-card p-6 text-card-foreground";

/** Renders the live chapter-writing step. */
export function ChapterGenerationStep({
  toc,
  chapters,
  currentIndex,
  streamingContent,
  isGenerating,
  isPaused,
  retryCount,
  error,
  isComplete,
  onTogglePause,
  onRegenerate,
  onContinue,
}: ChapterGenerationStepProps): ReactElement {
  const total = toc.length;
  const done = chapters.length;
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);
  const currentTitle = toc[currentIndex]?.title ?? "";

  return (
    <section className={CARD_CLASS} aria-label="Writing chapters">
      <div>
        <h2 className="text-lg font-semibold">Writing your book</h2>
        <p className="text-sm text-muted-foreground">
          {isComplete
            ? "All chapters are written. Review and edit next."
            : "Chapters are written one at a time. You can pause any time."}
        </p>
      </div>

      <div>
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium">
            {done.toString()} of {total.toString()} chapters
          </span>
          <span className="text-muted-foreground">{percent.toString()}%</span>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${percent.toString()}%` }}
          />
        </div>
      </div>

      {!isComplete && (isGenerating || isPaused) && (
        <div className="rounded-lg border bg-background p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium">
              {isPaused ? "Paused" : "Writing"} chapter {(currentIndex + 1).toString()}
              {currentTitle !== "" ? `: ${currentTitle}` : ""}
              {retryCount > 0 && !isPaused ? ` · retry ${retryCount.toString()}` : ""}
            </p>
            {isGenerating && !isPaused && (
              <span
                aria-hidden="true"
                className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent"
              />
            )}
          </div>
          {streamingContent !== "" && (
            <pre className="mt-3 max-h-64 overflow-y-auto whitespace-pre-wrap break-words text-sm text-muted-foreground">
              {streamingContent}
            </pre>
          )}
        </div>
      )}

      {error !== null && (
        <p
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {error.message} — resume to try again.
        </p>
      )}

      {chapters.length > 0 && (
        <ul className="flex flex-col gap-1 text-sm">
          {chapters.map((chapter) => (
            <li key={chapter.chapterNumber} className="flex items-center gap-2 text-muted-foreground">
              <span className="text-primary">✓</span>
              Chapter {chapter.chapterNumber}: {chapter.title}
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap justify-end gap-3 border-t pt-4">
        {!isComplete && (
          <button
            type="button"
            onClick={onTogglePause}
            className="rounded-md border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {isPaused ? "Resume writing" : "Pause"}
          </button>
        )}
        {chapters.length > 0 && (
          <button
            type="button"
            onClick={onRegenerate}
            disabled={isGenerating && !isPaused}
            className="rounded-md border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
          >
            Rewrite last chapter
          </button>
        )}
        <button
          type="button"
          onClick={onContinue}
          disabled={!isComplete}
          className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
        >
          Review manuscript
        </button>
      </div>
    </section>
  );
}
