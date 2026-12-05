/**
 * @file Vector Generator preview — presentational result/loading/empty panel.
 * @layer feature:vector-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it renders whatever state it is handed (loading / empty /
 * result) and delegates the download side effect to the page via `onDownload`.
 * The page owns error presentation and only ever passes a result on success.
 */
import type { ReactElement } from "react";
import type { VectorResult } from "./api";

/** Props for {@link VectorPreview}. */
export interface VectorPreviewProps {
  /** True while a generation request is in flight. */
  isPending: boolean;
  /** The generated vector, or null before the first successful run. */
  result: VectorResult | null;
  /** Called when the user asks to download the current result. */
  onDownload: () => void;
}

/** Renders the generated vector, plus loading and empty placeholders. */
export function VectorPreview({ isPending, result, onDownload }: VectorPreviewProps): ReactElement {
  return (
    <div className="flex flex-col gap-2 rounded-lg border bg-card p-6 text-card-foreground">
      <h2 className="text-base font-semibold">Result</h2>
      <p className="text-sm text-muted-foreground">Your generated SVG vector.</p>
      <div className="mt-2">
        {isPending ? (
          <div
            className="flex aspect-square flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-border bg-muted/30 text-muted-foreground"
            data-testid="vector-loading"
          >
            <span className="text-sm">Creating your vector…</span>
          </div>
        ) : result === null ? (
          <div className="flex aspect-square flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-muted/30 px-4 text-center text-muted-foreground">
            <span className="text-sm">Your vector will appear here.</span>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg border bg-white">
              <img
                src={result.url}
                alt="Generated vector"
                className="max-h-full max-w-full object-contain"
              />
            </div>
            <button
              type="button"
              onClick={onDownload}
              className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Download SVG
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
