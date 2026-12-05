/**
 * @file Morph Me result — presentational result/loading/empty panel.
 * @layer feature:morph-me (components)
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
import type { MorphResult as MorphResultData } from "./api";

/** Props for {@link MorphResult}. */
export interface MorphResultProps {
  /** True while a transformation request is in flight. */
  isPending: boolean;
  /** The transformed image, or null before the first successful run. */
  result: MorphResultData | null;
  /** Called with the desired format when the user asks to download. */
  onDownload: (format: "png" | "jpg") => void;
}

const DOWNLOAD_BUTTON_CLASS =
  "inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Renders the transformed image, plus loading and empty placeholders. */
export function MorphResult({ isPending, result, onDownload }: MorphResultProps): ReactElement {
  return (
    <div className="flex flex-col gap-2 rounded-lg border bg-card p-6 text-card-foreground">
      <h2 className="text-base font-semibold">Result</h2>
      <p className="text-sm text-muted-foreground">Your transformed image.</p>
      <div className="mt-2">
        {isPending ? (
          <div
            className="flex aspect-square flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-border bg-muted/30 text-muted-foreground"
            data-testid="morph-loading"
          >
            <span className="text-sm">Transforming your selfie…</span>
          </div>
        ) : result === null ? (
          <div className="flex aspect-square flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-muted/30 px-4 text-center text-muted-foreground">
            <span className="text-sm">Your transformed image will appear here.</span>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg border bg-white">
              <img
                src={result.url}
                alt="Transformed image"
                className="max-h-full max-w-full object-contain"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onDownload("png");
                }}
                className={`${DOWNLOAD_BUTTON_CLASS} flex-1`}
              >
                Download PNG
              </button>
              <button
                type="button"
                onClick={() => {
                  onDownload("jpg");
                }}
                className={`${DOWNLOAD_BUTTON_CLASS} flex-1`}
              >
                Download JPG
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
