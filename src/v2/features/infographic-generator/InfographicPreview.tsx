/**
 * @file Infographic Generator preview — presentational result/loading/empty panel.
 * @layer feature:infographic-generator (components)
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
import type { ProcessedContent } from "./api";
import type { DownloadFormat } from "./constants";

/** Props for {@link InfographicPreview}. */
export interface InfographicPreviewProps {
  /** True while the content-extraction step is in flight. */
  isProcessing: boolean;
  /** True while the image-render step is in flight. */
  isGenerating: boolean;
  /** The generated image URL, or null before the first successful run. */
  imageUrl: string | null;
  /** The extracted content behind the current image, or null. */
  processedContent: ProcessedContent | null;
  /** Called when the user asks to re-render the current content. */
  onRegenerate: () => void;
  /** Called when the user asks to download the current image. */
  onDownload: (format: DownloadFormat) => void;
}

const ACTION_CLASS =
  "inline-flex w-full items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

/** Renders the generated infographic, plus loading and empty placeholders. */
export function InfographicPreview({
  isProcessing,
  isGenerating,
  imageUrl,
  processedContent,
  onRegenerate,
  onDownload,
}: InfographicPreviewProps): ReactElement {
  const busy = isProcessing || isGenerating;

  return (
    <div className="flex flex-col gap-2 rounded-lg border bg-card p-6 text-card-foreground">
      <h2 className="text-base font-semibold">Preview</h2>
      <p className="text-sm text-muted-foreground">
        {imageUrl !== null ? "Your generated infographic" : "Your infographic will appear here"}
      </p>
      <div className="mt-2">
        {imageUrl !== null ? (
          <div className="flex flex-col gap-4">
            <div className="overflow-hidden rounded-lg border bg-muted">
              <img src={imageUrl} alt="Generated infographic" className="h-auto w-full" />
            </div>

            {processedContent !== null && (
              <div className="flex flex-col gap-2 rounded-lg bg-muted/50 p-4 text-sm">
                <p>
                  <span className="font-medium text-foreground">Headline:</span>{" "}
                  <span className="text-muted-foreground">{processedContent.headline}</span>
                </p>
                <p>
                  <span className="font-medium text-foreground">Type:</span>{" "}
                  <span className="text-muted-foreground">{processedContent.contentType}</span>
                </p>
                <div>
                  <span className="font-medium text-foreground">Key points:</span>
                  <ul className="mt-1 list-inside list-disc space-y-1 text-muted-foreground">
                    {processedContent.points.map((point, index) => (
                      <li key={`${index.toString()}-${point}`}>{point}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={onRegenerate}
                disabled={isGenerating}
                className={ACTION_CLASS}
              >
                Regenerate
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onDownload("png");
                  }}
                  disabled={isGenerating}
                  className="inline-flex w-full items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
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
        ) : busy ? (
          <div
            className="flex min-h-[360px] flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-border bg-muted/30 px-4 text-center text-muted-foreground"
            data-testid="infographic-loading"
          >
            <span className="text-sm">
              {isProcessing
                ? "Extracting the key points from your content…"
                : "Generating your infographic…"}
            </span>
          </div>
        ) : (
          <div className="flex min-h-[360px] flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-muted/30 px-6 text-center text-muted-foreground">
            <span className="font-medium text-foreground">Your infographic will appear here</span>
            <span className="mx-auto max-w-xs text-sm">
              Add your content, pick a visual style and size, then generate to see your
              infographic.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
