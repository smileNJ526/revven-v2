/**
 * @file Book Cover Generator preview — presentational result/loading/empty panel.
 * @layer feature:book-cover-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it renders whatever state it is handed (loading / empty /
 * result) and delegates the regenerate and download side effects to the page.
 * The page owns error presentation and only ever passes a result on success.
 */
import type { ReactElement } from "react";
import type { DownloadFormat } from "./constants";

/** Props for {@link BookCoverPreview}. */
export interface BookCoverPreviewProps {
  /** True while a cover is being generated. */
  isGenerating: boolean;
  /** The generated image URL, or null before the first successful run. */
  imageUrl: string | null;
  /** Called when the user asks for a fresh cover from the same details. */
  onRegenerate: () => void;
  /** Called when the user asks to download the current image. */
  onDownload: (format: DownloadFormat) => void;
}

const ACTION_CLASS =
  "inline-flex w-full items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";
const PRIMARY_ACTION_CLASS =
  "inline-flex w-full items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

/** Renders the generated book cover, plus loading and empty placeholders. */
export function BookCoverPreview({
  isGenerating,
  imageUrl,
  onRegenerate,
  onDownload,
}: BookCoverPreviewProps): ReactElement {
  return (
    <div className="flex flex-col gap-2 rounded-lg border bg-card p-6 text-card-foreground">
      <h2 className="text-base font-semibold">Preview</h2>
      <p className="text-sm text-muted-foreground">
        {imageUrl !== null ? "Your generated book cover" : "Your book cover will appear here"}
      </p>
      <div className="mt-2">
        {imageUrl !== null ? (
          <div className="flex flex-col gap-4">
            <div className="mx-auto w-full max-w-xs overflow-hidden rounded-lg border bg-muted">
              <img src={imageUrl} alt="Generated book cover" className="h-auto w-full" />
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={onRegenerate}
                disabled={isGenerating}
                className={ACTION_CLASS}
              >
                {isGenerating ? "Regenerating…" : "Regenerate"}
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onDownload("png");
                  }}
                  disabled={isGenerating}
                  className={PRIMARY_ACTION_CLASS}
                >
                  Download PNG
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDownload("jpg");
                  }}
                  disabled={isGenerating}
                  className={ACTION_CLASS}
                >
                  Download JPG
                </button>
              </div>
            </div>
          </div>
        ) : isGenerating ? (
          <div
            className="flex min-h-[360px] flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-border bg-muted/30 px-4 text-center text-muted-foreground"
            data-testid="book-cover-loading"
          >
            <span className="text-sm">Generating your book cover…</span>
          </div>
        ) : (
          <div className="flex min-h-[360px] flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-muted/30 px-6 text-center text-muted-foreground">
            <span className="font-medium text-foreground">Your book cover will appear here</span>
            <span className="mx-auto max-w-xs text-sm">
              Fill in your book details, then generate to see your cover.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
