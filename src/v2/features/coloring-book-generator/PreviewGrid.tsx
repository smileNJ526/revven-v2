/**
 * @file Coloring Book Generator preview grid — review, rotate, delete, zoom.
 * @layer feature:coloring-book-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: renders the cover + pages as a grid, exposes rotate/delete per
 * page, and a fullscreen viewer with prev/next. All mutations bubble up to the
 * page (which re-indexes and persists).
 */
import { useState, type ReactElement } from "react";
import {
  ArrowUturnRightIcon,
  ArrowsPointingOutIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  TrashIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import { ICON_BUTTON, PRIMARY_BUTTON, SECONDARY_BUTTON } from "./styles";
import type { ColoringPage } from "./types";

/** Props for {@link PreviewGrid}. */
export interface PreviewGridProps {
  coverUrl: string | undefined;
  pages: readonly ColoringPage[];
  onDelete: (pageNumber: number) => void;
  onRotate: (pageNumber: number) => void;
  onBack: () => void;
  onContinue: () => void;
}

/** Grid preview with per-page controls and a fullscreen viewer. */
export function PreviewGrid({
  coverUrl,
  pages,
  onDelete,
  onRotate,
  onBack,
  onContinue,
}: PreviewGridProps): ReactElement {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const hasCover = coverUrl !== undefined && coverUrl !== "";
  const active = activeIndex !== null ? pages[activeIndex] : undefined;

  return (
    <section className="flex flex-col gap-6" aria-label="Preview pages">
      <div>
        <h2 className="text-base font-semibold">Review your book</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Rotate or remove any page, or tap a page to view it full screen.
        </p>
      </div>

      {pages.length === 0 ? (
        <div className="rounded-lg border bg-card p-8 text-center text-sm text-muted-foreground">
          No pages yet. Go back and generate some pages first.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {hasCover ? (
            <figure className="overflow-hidden rounded-lg border bg-card">
              <div className="flex aspect-[3/4] items-center justify-center overflow-hidden bg-muted">
                <img src={coverUrl} alt="Book cover" className="h-full w-full object-contain" />
              </div>
              <figcaption className="px-2 py-1.5 text-center text-xs font-medium text-muted-foreground">
                Cover
              </figcaption>
            </figure>
          ) : null}

          {pages.map((page, index) => (
            <figure key={page.pageNumber} className="overflow-hidden rounded-lg border bg-card">
              <div className="relative flex aspect-[3/4] items-center justify-center overflow-hidden bg-muted">
                <img
                  src={page.imageUrl}
                  alt={`Page ${page.pageNumber.toString()}`}
                  className="h-full w-full object-contain transition-transform"
                  style={{ transform: `rotate(${(page.rotation ?? 0).toString()}deg)` }}
                />
                <span className="absolute left-1.5 top-1.5 rounded bg-background/85 px-1.5 py-0.5 text-[10px] font-semibold text-foreground">
                  {page.pageNumber}
                </span>
              </div>
              <figcaption className="flex items-center justify-center gap-1.5 px-2 py-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setActiveIndex(index);
                  }}
                  aria-label={`View page ${page.pageNumber.toString()} full screen`}
                  className={ICON_BUTTON}
                >
                  <ArrowsPointingOutIcon className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onRotate(page.pageNumber);
                  }}
                  aria-label={`Rotate page ${page.pageNumber.toString()}`}
                  className={ICON_BUTTON}
                >
                  <ArrowUturnRightIcon className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDelete(page.pageNumber);
                  }}
                  aria-label={`Delete page ${page.pageNumber.toString()}`}
                  className={`${ICON_BUTTON} text-destructive hover:bg-destructive/10`}
                >
                  <TrashIcon className="h-4 w-4" />
                </button>
              </figcaption>
            </figure>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={onBack} className={SECONDARY_BUTTON}>
          Back
        </button>
        <button
          type="button"
          onClick={onContinue}
          disabled={pages.length === 0}
          className={PRIMARY_BUTTON}
        >
          Continue to export
        </button>
      </div>

      {active !== undefined && activeIndex !== null ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Page ${active.pageNumber.toString()} full screen`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => {
            setActiveIndex(null);
          }}
        >
          <button
            type="button"
            aria-label="Close"
            onClick={() => {
              setActiveIndex(null);
            }}
            className="absolute right-4 top-4 rounded-full bg-background/90 p-2 text-foreground hover:bg-background"
          >
            <XMarkIcon className="h-6 w-6" />
          </button>
          <button
            type="button"
            aria-label="Previous page"
            disabled={activeIndex <= 0}
            onClick={(event) => {
              event.stopPropagation();
              setActiveIndex(Math.max(0, activeIndex - 1));
            }}
            className="absolute left-4 rounded-full bg-background/90 p-2 text-foreground hover:bg-background disabled:opacity-40"
          >
            <ChevronLeftIcon className="h-6 w-6" />
          </button>
          <img
            src={active.imageUrl}
            alt={`Page ${active.pageNumber.toString()}`}
            className="max-h-[85vh] max-w-[85vw] object-contain"
            style={{ transform: `rotate(${(active.rotation ?? 0).toString()}deg)` }}
            onClick={(event) => {
              event.stopPropagation();
            }}
          />
          <button
            type="button"
            aria-label="Next page"
            disabled={activeIndex >= pages.length - 1}
            onClick={(event) => {
              event.stopPropagation();
              setActiveIndex(Math.min(pages.length - 1, activeIndex + 1));
            }}
            className="absolute right-4 rounded-full bg-background/90 p-2 text-foreground hover:bg-background disabled:opacity-40"
          >
            <ChevronRightIcon className="h-6 w-6" />
          </button>
        </div>
      ) : null}
    </section>
  );
}
