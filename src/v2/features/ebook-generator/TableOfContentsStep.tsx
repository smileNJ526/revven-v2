/**
 * @file Ebook table-of-contents step — presentational; generate and edit the TOC.
 * @layer feature:ebook-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: renders an editable TOC and emits the full updated list via
 * `onChange`; the page performs generation and re-numbers on save.
 */
import { type ReactElement } from "react";
import type { TocEntry } from "./api";

/** Props for {@link TableOfContentsStep}. */
export interface TableOfContentsStepProps {
  /** The editable table of contents. */
  toc: readonly TocEntry[];
  /** True while a TOC is generating. */
  isGenerating: boolean;
  /** Requests a fresh AI-generated TOC. */
  onGenerate: () => void;
  /** Emits the updated TOC. */
  onChange: (toc: readonly TocEntry[]) => void;
  /** Advances to live chapter generation. */
  onNext: () => void;
  /** Returns to the cover step. */
  onBack: () => void;
}

function renumber(entries: readonly TocEntry[]): TocEntry[] {
  return entries.map((entry, index) => ({ ...entry, chapterNumber: index + 1 }));
}

const CARD_CLASS = "flex flex-col gap-5 rounded-lg border bg-card p-6 text-card-foreground";

/** Renders the table-of-contents editor step. */
export function TableOfContentsStep({
  toc,
  isGenerating,
  onGenerate,
  onChange,
  onNext,
  onBack,
}: TableOfContentsStepProps): ReactElement {
  function updateEntry(index: number, patch: Partial<TocEntry>): void {
    onChange(toc.map((entry, i) => (i === index ? { ...entry, ...patch } : entry)));
  }
  function removeEntry(index: number): void {
    onChange(renumber(toc.filter((_, i) => i !== index)));
  }
  function move(index: number, direction: -1 | 1): void {
    const target = index + direction;
    if (target < 0 || target >= toc.length) {
      return;
    }
    const next = [...toc];
    const moved = next[index];
    const swap = next[target];
    if (moved === undefined || swap === undefined) {
      return;
    }
    next[index] = swap;
    next[target] = moved;
    onChange(renumber(next));
  }
  function addEntry(): void {
    onChange(
      renumber([
        ...toc,
        { chapterNumber: toc.length + 1, title: "New chapter", description: "", keyPoints: [] },
      ]),
    );
  }

  return (
    <section className={CARD_CLASS} aria-label="Table of contents">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Table of contents</h2>
          <p className="text-sm text-muted-foreground">
            Generate a structure, then reorder, rename, or remove chapters.
          </p>
        </div>
        <button
          type="button"
          onClick={onGenerate}
          disabled={isGenerating}
          className="inline-flex items-center justify-center rounded-md border border-input bg-background px-3 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isGenerating ? "Generating…" : toc.length > 0 ? "Regenerate" : "Generate contents"}
        </button>
      </div>

      {toc.length === 0 ? (
        <p className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
          No chapters yet. Generate a table of contents to get started.
        </p>
      ) : (
        <ol className="flex flex-col gap-3">
          {toc.map((entry, index) => (
            <li key={index} className="rounded-lg border bg-background p-4">
              <div className="flex items-start gap-3">
                <span className="mt-2 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                  {entry.chapterNumber}
                </span>
                <div className="flex-1">
                  <input
                    value={entry.title}
                    onChange={(event) => {
                      updateEntry(index, { title: event.target.value });
                    }}
                    aria-label={`Chapter ${entry.chapterNumber.toString()} title`}
                    className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-medium shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  <textarea
                    value={entry.description}
                    rows={2}
                    onChange={(event) => {
                      updateEntry(index, { description: event.target.value });
                    }}
                    aria-label={`Chapter ${entry.chapterNumber.toString()} description`}
                    placeholder="What this chapter covers…"
                    className="mt-2 block w-full resize-none rounded-md border border-input bg-background px-3 py-2 text-sm text-muted-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </div>
                <div className="flex shrink-0 flex-col gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      move(index, -1);
                    }}
                    disabled={index === 0}
                    aria-label="Move chapter up"
                    className="rounded border px-2 py-1 text-xs transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      move(index, 1);
                    }}
                    disabled={index === toc.length - 1}
                    aria-label="Move chapter down"
                    className="rounded border px-2 py-1 text-xs transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      removeEntry(index);
                    }}
                    aria-label="Remove chapter"
                    className="rounded border px-2 py-1 text-xs text-destructive transition-colors hover:bg-destructive/10"
                  >
                    ✕
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}

      {toc.length > 0 && (
        <button
          type="button"
          onClick={addEntry}
          className="self-start rounded-md border border-dashed px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          + Add chapter
        </button>
      )}

      <div className="flex justify-between gap-3 border-t pt-4">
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
          disabled={toc.length === 0}
          className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
        >
          Start writing chapters
        </button>
      </div>
    </section>
  );
}
