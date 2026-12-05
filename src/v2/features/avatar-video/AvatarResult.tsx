/**
 * @file Avatar Video preview — presentational result/loading/empty panel.
 * @layer feature:avatar-video (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it renders whatever state it is handed (loading / empty /
 * result) and delegates the download side effect to the page via `onDownload`.
 * The page owns error presentation and only ever passes a video URL on success.
 */
import type { ReactElement } from "react";

/** Props for {@link AvatarResult}. */
export interface AvatarResultProps {
  /** True while a job is submitting or being polled to completion. */
  isPending: boolean;
  /** A human-readable progress message shown while pending. */
  statusMessage: string | null;
  /** The finished video URL, or null before the first successful run. */
  videoUrl: string | null;
  /** Called when the user asks to download the current result. */
  onDownload: () => void;
}

/** Renders the generated avatar video, plus loading and empty placeholders. */
export function AvatarResult({
  isPending,
  statusMessage,
  videoUrl,
  onDownload,
}: AvatarResultProps): ReactElement {
  return (
    <div className="flex flex-col gap-2 rounded-lg border bg-card p-6 text-card-foreground">
      <h2 className="text-base font-semibold">Result</h2>
      <p className="text-sm text-muted-foreground">Your generated avatar video.</p>
      <div className="mt-2">
        {isPending ? (
          <div
            className="flex aspect-video flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-border bg-muted/30 px-4 text-center text-muted-foreground"
            data-testid="avatar-loading"
          >
            <span className="text-sm">
              {statusMessage !== null && statusMessage !== ""
                ? statusMessage
                : "Creating your avatar video…"}
            </span>
          </div>
        ) : videoUrl === null ? (
          <div className="flex aspect-video flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-muted/30 px-4 text-center text-muted-foreground">
            <span className="text-sm">Your avatar video will appear here.</span>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex aspect-video items-center justify-center overflow-hidden rounded-lg border bg-black">
              <video
                src={videoUrl}
                controls
                aria-label="Generated avatar video"
                className="max-h-full max-w-full object-contain"
              />
            </div>
            <button
              type="button"
              onClick={onDownload}
              className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Download video
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
