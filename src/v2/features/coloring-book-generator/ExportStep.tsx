/**
 * @file Coloring Book Generator export step — choose pages and download a PDF.
 * @layer feature:coloring-book-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: owns only the local page selection. The PDF has a hard 30-page
 * limit, so this step provides Select all / First 30 / Deselect helpers and
 * blocks export past the cap. The page performs the optimize + download.
 */
import { useState, type ReactElement } from "react";
import { ArrowDownTrayIcon, ArrowPathIcon } from "@heroicons/react/24/outline";
import { MAX_EXPORT_PAGES } from "./constants";
import { CARD_CLASS, PRIMARY_BUTTON, SECONDARY_BUTTON } from "./styles";
import type { ColoringPage } from "./types";

/** Props for {@link ExportStep}. */
export interface ExportStepProps {
  title: string;
  coverUrl: string | undefined;
  pages: readonly ColoringPage[];
  isExporting: boolean;
  error: Error | null;
  onExport: (selectedPageNumbers: readonly number[]) => void;
  onBack: () => void;
}

function firstN(pages: readonly ColoringPage[], count: number): Set<number> {
  return new Set(pages.slice(0, count).map((page) => page.pageNumber));
}

/** Page-selection + PDF export panel. */
export function ExportStep({
  title,
  coverUrl,
  pages,
  isExporting,
  error,
  onExport,
  onBack,
}: ExportStepProps): ReactElement {
  const [selected, setSelected] = useState<Set<number>>(() => firstN(pages, MAX_EXPORT_PAGES));

  const selectedCount = selected.size;
  const overLimit = selectedCount > MAX_EXPORT_PAGES;
  const hasCover = coverUrl !== undefined && coverUrl !== "";
  const canExport = selectedCount > 0 && !overLimit && !isExporting;

  function toggle(pageNumber: number): void {
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(pageNumber)) {
        next.delete(pageNumber);
      } else {
        next.add(pageNumber);
      }
      return next;
    });
  }

  return (
    <section className="flex flex-col gap-6" aria-label="Export">
      <div>
        <h2 className="text-base font-semibold">Export your PDF</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Choose which pages to include. PDFs can hold up to {MAX_EXPORT_PAGES} pages.
        </p>
      </div>

      <div className={`${CARD_CLASS} flex flex-col gap-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-foreground">
            <span className="font-semibold">{selectedCount}</span> of {pages.length} pages selected
            {hasCover ? " (cover always included)" : ""}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setSelected(new Set(pages.map((page) => page.pageNumber)));
              }}
              className={SECONDARY_BUTTON}
            >
              Select all
            </button>
            <button
              type="button"
              onClick={() => {
                setSelected(firstN(pages, MAX_EXPORT_PAGES));
              }}
              className={SECONDARY_BUTTON}
            >
              First {MAX_EXPORT_PAGES}
            </button>
            <button
              type="button"
              onClick={() => {
                setSelected(new Set());
              }}
              className={SECONDARY_BUTTON}
            >
              Deselect all
            </button>
          </div>
        </div>

        {overLimit ? (
          <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            Please select {MAX_EXPORT_PAGES} pages or fewer to export.
          </p>
        ) : null}

        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
          {pages.map((page) => {
            const isSelected = selected.has(page.pageNumber);
            return (
              <button
                type="button"
                key={page.pageNumber}
                onClick={() => {
                  toggle(page.pageNumber);
                }}
                aria-pressed={isSelected}
                className={`relative overflow-hidden rounded-md border-2 transition-colors ${
                  isSelected ? "border-primary" : "border-transparent hover:border-input"
                }`}
              >
                <img
                  src={page.imageUrl}
                  alt={`Page ${page.pageNumber.toString()}`}
                  className="aspect-[3/4] w-full object-cover"
                  style={{ transform: `rotate(${(page.rotation ?? 0).toString()}deg)` }}
                />
                <span className="absolute left-1 top-1 rounded bg-background/85 px-1.5 py-0.5 text-[10px] font-semibold text-foreground">
                  {page.pageNumber}
                </span>
                {isSelected ? (
                  <span className="absolute inset-0 flex items-center justify-center bg-primary/20">
                    <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground">
                      ✓
                    </span>
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {error !== null ? (
        <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error.message}
        </p>
      ) : null}

      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={onBack} className={SECONDARY_BUTTON}>
          Back
        </button>
        <button
          type="button"
          onClick={() => {
            onExport([...selected].sort((a, b) => a - b));
          }}
          disabled={!canExport}
          className={PRIMARY_BUTTON}
        >
          {isExporting ? (
            <>
              <ArrowPathIcon className="h-4 w-4 animate-spin" />
              Preparing PDF…
            </>
          ) : (
            <>
              <ArrowDownTrayIcon className="h-4 w-4" />
              Download “{title.trim() === "" ? "coloring-book" : title}” PDF
            </>
          )}
        </button>
      </div>
    </section>
  );
}
