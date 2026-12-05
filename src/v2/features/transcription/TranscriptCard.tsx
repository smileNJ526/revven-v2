/**
 * @file Transcript output card: editable text area with copy/download/save actions.
 * @layer feature:transcription (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import {
  AudioLinesIcon,
  BookmarkIcon,
  CopyIcon,
  DownloadIcon,
  FileTextIcon,
  Loader2Icon,
} from "lucide-react";
import type { ReactElement } from "react";

/** Props for {@link TranscriptCard}. */
export interface TranscriptCardProps {
  /** Current transcript text (empty string when none). */
  readonly transcription: string;
  /** Called when the user edits the textarea. */
  readonly onTranscriptionChange: (value: string) => void;
  /** True while a transcription is running. */
  readonly isLoading: boolean;
  /** Called when the user clicks Copy. */
  readonly onCopy: () => void;
  /** Called when the user clicks Download. */
  readonly onDownload: () => void;
  /** Called when the user clicks Save. `undefined` hides the Save button. */
  readonly onSave?: () => void;
  /** True while a save is in progress (disables the Save button). */
  readonly isSaving?: boolean;
}

/** Renders the transcript output area with copy, download, and optional save. */
export function TranscriptCard({
  transcription,
  onTranscriptionChange,
  isLoading,
  onCopy,
  onDownload,
  onSave,
  isSaving = false,
}: TranscriptCardProps): ReactElement {
  const wordCount = transcription.trim() ? transcription.trim().split(/\s+/).length : 0;

  return (
    <div
      className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm"
      data-testid="transcript-card"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/40 bg-muted/30 px-5 py-4">
        <div className="flex items-center gap-2">
          <FileTextIcon className="h-4 w-4 text-primary" aria-hidden="true" />
          <h2 className="text-sm font-semibold tracking-wide text-foreground">Transcript</h2>
          {wordCount > 0 && (
            <span className="text-xs text-muted-foreground">
              · {wordCount.toLocaleString()} words
            </span>
          )}
        </div>

        {transcription !== "" && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCopy}
              className="flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
            >
              <CopyIcon className="h-3.5 w-3.5" aria-hidden="true" />
              Copy
            </button>
            <button
              type="button"
              onClick={onDownload}
              className="flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
            >
              <DownloadIcon className="h-3.5 w-3.5" aria-hidden="true" />
              Download
            </button>
            {onSave !== undefined && (
              <button
                type="button"
                onClick={onSave}
                disabled={isSaving}
                aria-label="Save transcript"
                className="flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-50"
              >
                {isSaving ? (
                  <Loader2Icon className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <BookmarkIcon className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {isSaving ? "Saving…" : "Save"}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Body */}
      <div className="p-5 sm:p-6">
        {transcription !== "" ? (
          <textarea
            value={transcription}
            onChange={(e) => { onTranscriptionChange(e.target.value); }}
            className="min-h-[320px] w-full resize-y rounded-lg border border-border bg-background px-3 py-2 text-sm leading-relaxed placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
            placeholder="Transcription will appear here…"
          />
        ) : isLoading ? (
          <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
            <Loader2Icon className="h-8 w-8 animate-spin text-primary" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-foreground">Transcribing your audio…</p>
              <p className="text-xs text-muted-foreground">
                This can take a moment for longer files.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border/70 bg-muted/10 px-6 py-20 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <AudioLinesIcon className="h-7 w-7" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">
                Your transcript will appear here
              </p>
              <p className="mx-auto max-w-xs text-xs text-muted-foreground">
                Add an audio file, URL, or recording on the left, then hit Transcribe.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
