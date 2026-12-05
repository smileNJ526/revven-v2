/**
 * @file Transcription source-input card: upload / URL / record tabs.
 * @layer feature:transcription (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Fully presentational — all state and handlers come from the page via props.
 */
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  ClockIcon,
  CopyIcon,
  FileAudio2Icon,
  LinkIcon,
  Loader2Icon,
  MicIcon,
  UploadIcon,
  XIcon,
} from "lucide-react";
import { useRef, useState, type ReactElement } from "react";
import {
  FORMAT_MODES,
  MAX_BULK_FILES,
  type FileQueueItem,
  type FileStatus,
  type FormatMode,
  type SourceTab,
} from "./types";

/** Props for {@link SourceCard}. */
export interface SourceCardProps {
  /** Currently selected source tab. */
  readonly activeTab: SourceTab;
  /** Called when the user switches tabs. */
  readonly onTabChange: (tab: SourceTab) => void;
  /** Currently selected format mode. */
  readonly formatMode: FormatMode;
  /** Called when the user changes the format mode. */
  readonly onFormatModeChange: (mode: FormatMode) => void;
  /** Current value of the URL input. */
  readonly url: string;
  /** Called when the user edits the URL field. */
  readonly onUrlChange: (value: string) => void;
  /** Current upload-queue contents. */
  readonly files: FileQueueItem[];
  /** Called when the user picks files via the file dialog or drag-and-drop. */
  readonly onFilesSelected: (files: File[]) => void;
  /** Called when the user removes a file from the queue by index. */
  readonly onRemoveFile: (index: number) => void;
  /** Called to copy individual file transcript text. */
  readonly onCopyText: (text: string, label: string) => void;
  /** True while any transcription is running (disables inputs). */
  readonly isLoading: boolean;
  /** True while the microphone is recording. */
  readonly isRecording: boolean;
  /** Called when the user clicks "Transcribe" in the URL tab. */
  readonly onTranscribeUrl: () => void;
  /** Called when the user clicks "Transcribe" in the upload tab. */
  readonly onTranscribeFiles: () => void;
  /** Called when the user clicks the record/stop button. */
  readonly onToggleRecord: () => void;
}

function StatusBadge({ status }: { status: FileStatus }): ReactElement {
  if (status === "transcribing") {
    return (
      <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-primary">
        <Loader2Icon className="h-3 w-3 animate-spin" aria-hidden="true" /> Transcribing
      </span>
    );
  }
  if (status === "done") {
    return (
      <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-primary">
        <CheckCircle2Icon className="h-3 w-3" aria-hidden="true" /> Done
      </span>
    );
  }
  if (status === "error") {
    return (
      <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-destructive">
        <AlertCircleIcon className="h-3 w-3" aria-hidden="true" /> Error
      </span>
    );
  }
  return (
    <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-muted-foreground">
      <ClockIcon className="h-3 w-3" aria-hidden="true" /> Ready
    </span>
  );
}

/** Renders the three-tab source card (upload / URL / record). */
export function SourceCard({
  activeTab,
  onTabChange,
  formatMode,
  onFormatModeChange,
  url,
  onUrlChange,
  files,
  onFilesSelected,
  onRemoveFile,
  onCopyText,
  isLoading,
  isRecording,
  onTranscribeUrl,
  onTranscribeFiles,
  onToggleRecord,
}: SourceCardProps): ReactElement {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const selectedFormat = FORMAT_MODES.find((f) => f.value === formatMode);

  function handlePicked(list: FileList | null): void {
    const picked = Array.from(list ?? []);
    if (picked.length > 0) onFilesSelected(picked);
  }

  const tabClass = (tab: SourceTab): string =>
    [
      "flex-1 flex items-center justify-center gap-1.5 rounded-md py-2 text-sm font-medium transition-colors",
      activeTab === tab
        ? "bg-background text-foreground shadow-sm"
        : "text-muted-foreground hover:text-foreground",
    ].join(" ");

  return (
    <div
      className="overflow-hidden rounded-2xl border border-border/60 bg-card/50 shadow-sm"
      data-testid="source-card"
    >
      {/* Header */}
      <div className="flex items-center gap-2 border-b border-border/40 bg-muted/30 px-5 py-4">
        <FileAudio2Icon className="h-4 w-4 text-primary" aria-hidden="true" />
        <h2 className="text-sm font-semibold tracking-wide text-foreground">Add audio</h2>
      </div>

      <div className="space-y-6 p-5 sm:p-6">
        {/* Tabs */}
        <div className="flex gap-1 rounded-lg bg-muted p-1" role="tablist" aria-label="Audio source">
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === "upload"}
            className={tabClass("upload")}
            onClick={() => { onTabChange("upload"); }}
          >
            <UploadIcon className="h-4 w-4" aria-hidden="true" />
            Upload
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === "url"}
            className={tabClass("url")}
            onClick={() => { onTabChange("url"); }}
          >
            <LinkIcon className="h-4 w-4" aria-hidden="true" />
            URL
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === "record"}
            className={tabClass("record")}
            onClick={() => { onTabChange("record"); }}
          >
            <MicIcon className="h-4 w-4" aria-hidden="true" />
            Record
          </button>
        </div>

        {/* Upload tab */}
        {activeTab === "upload" && (
          <div className="space-y-4">
            {/* Drop zone */}
            <label
              htmlFor="transcription-file-input"
              onDragOver={(e) => {
                e.preventDefault();
                if (!isLoading) setDragActive(true);
              }}
              onDragLeave={() => { setDragActive(false); }}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                if (!isLoading) handlePicked(e.dataTransfer.files);
              }}
              className={[
                "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors",
                isLoading ? "pointer-events-none opacity-60" : "",
                dragActive
                  ? "border-primary/60 bg-primary/5"
                  : "border-border/70 bg-muted/20 hover:border-primary/40 hover:bg-muted/40",
              ].join(" ")}
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <UploadIcon className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="text-sm font-medium text-foreground">
                Drop a file here, or <span className="text-primary">browse</span>
              </p>
              <p className="text-xs text-muted-foreground">
                Audio or video · MP3, WAV, M4A, MP4 and more
              </p>
              <input
                id="transcription-file-input"
                ref={fileInputRef}
                type="file"
                accept="audio/*,video/*"
                multiple
                className="sr-only"
                disabled={isLoading}
                onChange={(e) => {
                  handlePicked(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>

            {/* File queue */}
            {files.length > 0 && (
              <ul className="space-y-2" aria-label="Upload queue">
                {files.map((f, idx) => (
                  <li
                    key={`${f.file.name}-${String(idx)}`}
                    className="flex items-center gap-3 rounded-lg border border-border/60 bg-muted/20 px-3 py-2"
                  >
                    <FileAudio2Icon
                      className="h-4 w-4 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-foreground">{f.file.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {(f.file.size / (1024 * 1024)).toFixed(1)} MB
                        {f.error ? ` · ${f.error}` : ""}
                      </p>
                    </div>
                    <StatusBadge status={f.status} />
                    {f.status === "done" && f.text !== undefined && (
                      <button
                        type="button"
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-muted-foreground transition-colors hover:text-foreground"
                        onClick={() => { onCopyText(f.text ?? "", f.file.name); }}
                        aria-label={`Copy transcript for ${f.file.name}`}
                      >
                        <CopyIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                    {!isLoading && (
                      <button
                        type="button"
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-muted-foreground transition-colors hover:text-destructive"
                        onClick={() => { onRemoveFile(idx); }}
                        aria-label={`Remove ${f.file.name}`}
                      >
                        <XIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}

            <p className="text-xs text-muted-foreground">
              Up to {MAX_BULK_FILES} files · 25&nbsp;MB each · processed one at a time.
            </p>

            <button
              type="button"
              onClick={onTranscribeFiles}
              disabled={files.length === 0 || isLoading}
              className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-50"
            >
              {isLoading ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2Icon className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Transcribing…
                </span>
              ) : files.length > 1 ? (
                `Transcribe ${String(files.length)} files`
              ) : (
                "Transcribe"
              )}
            </button>
          </div>
        )}

        {/* URL tab */}
        {activeTab === "url" && (
          <div className="space-y-4">
            <div className="space-y-2">
              <label
                htmlFor="audio-url"
                className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
              >
                Direct audio URL
              </label>
              <input
                id="audio-url"
                type="url"
                placeholder="https://example.com/audio.mp3"
                value={url}
                onChange={(e) => { onUrlChange(e.target.value); }}
                disabled={isLoading}
                className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm shadow-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-60"
              />
              <p className="text-xs leading-relaxed text-muted-foreground">
                Direct file links only (mp3, wav, m4a…). YouTube links aren't supported — download
                the audio first, then use Upload.
              </p>
            </div>
            <button
              type="button"
              onClick={onTranscribeUrl}
              disabled={!url || isLoading}
              className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-50"
            >
              {isLoading ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2Icon className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Transcribing…
                </span>
              ) : (
                "Transcribe URL"
              )}
            </button>
          </div>
        )}

        {/* Record tab */}
        {activeTab === "record" && (
          <div className="space-y-4">
            <div className="space-y-3 rounded-xl border border-border/60 bg-muted/20 px-4 py-6 text-center">
              <span
                className={[
                  "mx-auto flex h-14 w-14 items-center justify-center rounded-full",
                  isRecording ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary",
                ].join(" ")}
                aria-hidden="true"
              >
                <MicIcon
                  className={["h-6 w-6", isRecording ? "animate-pulse" : ""].join(" ")}
                  aria-hidden="true"
                />
              </span>
              <p className="text-sm text-muted-foreground">
                {isRecording
                  ? "Recording… click stop when you're done."
                  : "Record straight from your microphone (up to 10 minutes)."}
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleRecord}
              disabled={isLoading && !isRecording}
              className={[
                "w-full rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50",
                isRecording
                  ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  : "bg-primary text-primary-foreground hover:bg-primary/90",
              ].join(" ")}
            >
              {isLoading && !isRecording ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2Icon className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Transcribing…
                </span>
              ) : isRecording ? (
                <span className="flex items-center justify-center gap-2">
                  <MicIcon className="h-4 w-4 animate-pulse" aria-hidden="true" />
                  Stop recording
                </span>
              ) : (
                <span className="flex items-center justify-center gap-2">
                  <MicIcon className="h-4 w-4" aria-hidden="true" />
                  Start recording
                </span>
              )}
            </button>
          </div>
        )}

        {/* Output style selector — shared across all tabs */}
        <div className="space-y-2 border-t border-border/40 pt-5">
          <label
            htmlFor="format-mode"
            className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
          >
            Output style
          </label>
          <select
            id="format-mode"
            value={formatMode}
            onChange={(e) => { onFormatModeChange(e.target.value as FormatMode); }}
            disabled={isLoading}
            className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-60"
          >
            {FORMAT_MODES.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
          {selectedFormat !== undefined && (
            <p className="text-xs leading-relaxed text-muted-foreground">{selectedFormat.hint}</p>
          )}
        </div>
      </div>
    </div>
  );
}
