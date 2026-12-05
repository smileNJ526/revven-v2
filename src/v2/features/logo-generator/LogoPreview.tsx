/**
 * @file Logo Generator preview — presentational result/loading/empty panel.
 * @layer feature:logo-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it renders whatever state it is handed (loading / empty /
 * result) and delegates every side effect (download, regenerate, edit, brand
 * kit) to the page via callbacks. The page owns error presentation and only
 * ever passes logos on success.
 */
import type { ReactElement } from "react";
import type { GeneratedLogo } from "./api";

/** A download format the preview can request. */
export type DownloadFormat = "png" | "svg";

/** Props for {@link LogoPreview}. */
export interface LogoPreviewProps {
  /** True while a generation request is in flight. */
  isPending: boolean;
  /** The generated logos, empty before the first successful run. */
  logos: readonly GeneratedLogo[];
  /** Number of variations requested (drives the loading copy). */
  variationCount: number;
  /** Called when the user asks to download a logo in a format. */
  onDownload: (url: string, index: number, format: DownloadFormat) => void;
  /** Called when the user asks to regenerate (single-logo runs only). */
  onRegenerate: () => void;
  /** Called when the user asks to edit a logo in the creator. */
  onEditInCreator: (url: string) => void;
  /** Called when the user asks to build a brand kit from a logo. */
  onCreateBrandKit: (url: string) => void;
}

const ACTION_CLASS =
  "inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const PRIMARY_ACTION_CLASS =
  "inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Renders the generated logos, plus loading and empty placeholders. */
export function LogoPreview({
  isPending,
  logos,
  variationCount,
  onDownload,
  onRegenerate,
  onEditInCreator,
  onCreateBrandKit,
}: LogoPreviewProps): ReactElement {
  const description =
    logos.length > 0
      ? `${logos.length.toString()} logo${logos.length > 1 ? "s" : ""} generated`
      : "Your logos will appear here";

  return (
    <div className="flex flex-col gap-2 rounded-lg border bg-card p-6 text-card-foreground">
      <h2 className="text-base font-semibold">Preview</h2>
      <p className="text-sm text-muted-foreground">{description}</p>
      <div className="mt-2">
        {isPending ? (
          <div
            className="flex aspect-square flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-border bg-muted/30 px-4 text-center text-muted-foreground"
            data-testid="logo-loading"
          >
            <span className="text-sm font-medium text-foreground">Creating your logo…</span>
            <span className="text-sm">
              {variationCount > 1
                ? `Generating ${variationCount.toString()} professional variations`
                : "Generating a high-quality logo with AI"}
            </span>
            <span className="text-xs">This may take 10-20 seconds</span>
          </div>
        ) : logos.length === 0 ? (
          <div className="flex aspect-square flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-muted/30 px-4 text-center text-muted-foreground">
            <span className="text-sm">
              Fill in the form and select Generate Logo to create your professional logo.
            </span>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {logos.map((logo, index) => (
              <div key={`${logo.png}-${index.toString()}`} className="flex flex-col gap-3">
                <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg border bg-white p-4">
                  <img
                    src={logo.png}
                    alt={`Generated logo ${(index + 1).toString()}`}
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onDownload(logo.png, index, "png");
                    }}
                    className={`${ACTION_CLASS} flex-1`}
                  >
                    Download PNG
                  </button>
                  {logo.svg !== null && (
                    <button
                      type="button"
                      onClick={() => {
                        onDownload(logo.svg ?? "", index, "svg");
                      }}
                      className={`${ACTION_CLASS} flex-1`}
                    >
                      Download SVG
                    </button>
                  )}
                </div>
                {logos.length === 1 && (
                  <div className="flex flex-col gap-2">
                    <button type="button" onClick={onRegenerate} className={ACTION_CLASS}>
                      Regenerate
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onEditInCreator(logo.png);
                      }}
                      className={ACTION_CLASS}
                    >
                      Edit in Creator
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onCreateBrandKit(logo.png);
                      }}
                      className={PRIMARY_ACTION_CLASS}
                    >
                      Create Complete Brand Kit
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
