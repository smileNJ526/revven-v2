/**
 * @file Gamma result — presentational result/loading/empty panel.
 * @layer feature:gamma (components)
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
import type { GammaResult as GammaResultData } from "./api";

/** Props for {@link GammaResult}. */
export interface GammaResultProps {
  /** True while a generation request is in flight. */
  isPending: boolean;
  /** The generated presentation, or null before the first successful run. */
  result: GammaResultData | null;
  /** Called when the user asks to download the current result. */
  onDownload: () => void;
}

/** Renders the generated presentation, plus loading and empty placeholders. */
export function GammaResult({ isPending, result, onDownload }: GammaResultProps): ReactElement {
  return (
    <div className="flex flex-col gap-2 rounded-lg border bg-card p-6 text-card-foreground">
      <h2 className="text-base font-semibold">Result</h2>
      <p className="text-sm text-muted-foreground">Your generated PowerPoint deck.</p>
      <div className="mt-2">
        {isPending ? (
          <div
            className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-border bg-muted/30 px-4 text-center text-muted-foreground"
            data-testid="gamma-loading"
          >
            <span className="text-sm">Creating your presentation… this can take a few minutes.</span>
          </div>
        ) : result === null ? (
          <div className="flex min-h-48 flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-muted/30 px-4 text-center text-muted-foreground">
            <span className="text-sm">Your presentation will appear here.</span>
          </div>
        ) : (
          <div className="flex flex-col gap-4 rounded-lg border border-primary/40 bg-primary/5 p-6">
            <div>
              <h3 className="text-base font-semibold text-foreground">
                Your PowerPoint is ready
              </h3>
              <p className="text-sm text-muted-foreground">
                Download your presentation and start presenting.
              </p>
            </div>
            <button
              type="button"
              onClick={onDownload}
              className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Download PowerPoint
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
