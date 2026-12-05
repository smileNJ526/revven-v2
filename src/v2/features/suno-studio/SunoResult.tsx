/**
 * @file Suno Studio result — presentational result/loading/empty panel.
 * @layer feature:suno-studio (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it renders whatever state it is handed (loading / empty /
 * tracks / lyrics) and delegates side effects (download, copy) to the page via
 * `onDownload` / `onCopyLyrics`. The page owns error presentation and only ever
 * passes results on success.
 */
import type { ReactElement } from "react";
import type { SunoMode } from "./SunoForm";
import type { SunoTrack } from "./api";

/** Props for {@link SunoResult}. */
export interface SunoResultProps {
  /** The active sub-tool (drives copy + which result renders). */
  mode: SunoMode;
  /** True while a request/poll is in flight. */
  isPending: boolean;
  /** Generated tracks (music mode); empty before the first successful run. */
  tracks: readonly SunoTrack[];
  /** Generated lyrics (lyrics mode); empty before the first successful run. */
  lyrics: string;
  /** Called to download the given track's audio. */
  onDownload: (track: SunoTrack) => void;
  /** Called to copy the generated lyrics to the clipboard. */
  onCopyLyrics: () => void;
}

const EMPTY_CLASS =
  "flex min-h-[12rem] flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-muted/30 px-4 text-center text-muted-foreground";

/** Renders the generated tracks or lyrics, plus loading and empty placeholders. */
export function SunoResult({
  mode,
  isPending,
  tracks,
  lyrics,
  onDownload,
  onCopyLyrics,
}: SunoResultProps): ReactElement {
  const hasResult = mode === "music" ? tracks.length > 0 : lyrics !== "";

  return (
    <div className="flex flex-col gap-2 rounded-lg border bg-card p-6 text-card-foreground">
      <h2 className="text-base font-semibold">Result</h2>
      <p className="text-sm text-muted-foreground">
        {mode === "music" ? "Your generated tracks." : "Your generated lyrics."}
      </p>
      <div className="mt-2">
        {isPending ? (
          <div className={EMPTY_CLASS} data-testid="suno-loading">
            <span className="text-sm">
              {mode === "music" ? "Creating your music…" : "Writing your lyrics…"}
            </span>
            <span className="text-xs">This may take 1–2 minutes.</span>
          </div>
        ) : !hasResult ? (
          <div className={EMPTY_CLASS}>
            <span className="text-sm">
              {mode === "music"
                ? "Your tracks will appear here."
                : "Your lyrics will appear here."}
            </span>
          </div>
        ) : mode === "music" ? (
          <ul className="flex flex-col gap-4" aria-label="Generated tracks">
            {tracks.map((track, index) => (
              <li
                key={`${track.audioUrl}-${index.toString()}`}
                className="flex flex-col gap-3 rounded-lg border p-4"
              >
                <span className="text-sm font-medium text-foreground">{track.title}</span>
                <audio src={track.audioUrl} controls className="w-full">
                  <track kind="captions" />
                </audio>
                <button
                  type="button"
                  onClick={() => {
                    onDownload(track);
                  }}
                  className="inline-flex items-center justify-center self-start rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Download audio
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex flex-col gap-3">
            <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-lg border bg-muted/30 p-4 font-mono text-sm text-foreground">
              {lyrics}
            </pre>
            <button
              type="button"
              onClick={onCopyLyrics}
              className="inline-flex items-center justify-center self-start rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Copy lyrics
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
