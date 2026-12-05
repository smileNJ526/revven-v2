import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Upload,
  Link as LinkIcon,
  Mic,
  Loader2,
  Copy,
  FileAudio,
  CheckCircle2,
  AlertCircle,
  Clock,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  FORMAT_MODES,
  MAX_BULK_FILES,
  type FileQueueItem,
  type FileStatus,
  type FormatMode,
  type SourceTab,
} from "./types";

interface SourceCardProps {
  isDark: boolean;
  activeTab: SourceTab;
  onTabChange: (tab: SourceTab) => void;
  formatMode: FormatMode;
  onFormatModeChange: (mode: FormatMode) => void;
  url: string;
  onUrlChange: (value: string) => void;
  files: FileQueueItem[];
  onFilesSelected: (files: File[]) => void;
  onRemoveFile: (index: number) => void;
  onCopyText: (text: string, label: string) => void;
  isLoading: boolean;
  isRecording: boolean;
  onTranscribeUrl: () => void;
  onTranscribeFiles: () => void;
  onToggleRecord: () => void;
}

function StatusBadge({ status }: { status: FileStatus }) {
  if (status === "transcribing") {
    return (
      <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-primary">
        <Loader2 className="h-3 w-3 animate-spin" /> Transcribing
      </span>
    );
  }
  if (status === "done") {
    return (
      <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-primary">
        <CheckCircle2 className="h-3 w-3" /> Done
      </span>
    );
  }
  if (status === "error") {
    return (
      <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-destructive">
        <AlertCircle className="h-3 w-3" /> Error
      </span>
    );
  }
  return (
    <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-muted-foreground">
      <Clock className="h-3 w-3" /> Ready
    </span>
  );
}

export function SourceCard({
  isDark,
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
}: SourceCardProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const selectedFormat = FORMAT_MODES.find((f) => f.value === formatMode);

  const handlePicked = (list: FileList | null) => {
    const picked = Array.from(list || []);
    if (picked.length > 0) onFilesSelected(picked);
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-border/60 bg-card/50 shadow-sm backdrop-blur-sm">
      <div className="flex items-center gap-2 border-b border-border/40 bg-muted/30 px-5 py-4">
        <FileAudio className="h-4 w-4 text-primary" />
        <h2 className="text-sm font-semibold tracking-wide text-foreground">
          Add audio
        </h2>
      </div>

      <div className="space-y-6 p-5 sm:p-6">
        <Tabs value={activeTab} onValueChange={(v) => onTabChange(v as SourceTab)}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="upload">
              <Upload className="mr-1.5 h-4 w-4" /> Upload
            </TabsTrigger>
            <TabsTrigger value="url">
              <LinkIcon className="mr-1.5 h-4 w-4" /> URL
            </TabsTrigger>
            <TabsTrigger value="record">
              <Mic className="mr-1.5 h-4 w-4" /> Record
            </TabsTrigger>
          </TabsList>

          {/* UPLOAD */}
          <TabsContent value="upload" className="mt-4 space-y-4">
            <label
              htmlFor="transcription-file-input"
              onDragOver={(e) => {
                e.preventDefault();
                if (!isLoading) setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                if (!isLoading) handlePicked(e.dataTransfer.files);
              }}
              className={cn(
                "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors",
                isLoading && "pointer-events-none opacity-60",
                dragActive
                  ? "border-primary/60 bg-primary/5"
                  : "border-border/70 bg-muted/20 hover:border-primary/40 hover:bg-muted/40",
              )}
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Upload className="h-5 w-5" />
              </div>
              <p className="text-sm font-medium text-foreground">
                Drop a file here, or{" "}
                <span className="text-primary">browse</span>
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

            {files.length > 0 && (
              <ul className="space-y-2">
                {files.map((f, idx) => (
                  <li
                    key={`${f.file.name}-${idx}`}
                    className="flex items-center gap-3 rounded-lg border border-border/60 bg-muted/20 px-3 py-2"
                  >
                    <FileAudio className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-foreground">
                        {f.file.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {(f.file.size / (1024 * 1024)).toFixed(1)} MB
                        {f.error ? ` · ${f.error}` : ""}
                      </p>
                    </div>
                    <StatusBadge status={f.status} />
                    {f.status === "done" && f.text && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 shrink-0 text-muted-foreground hover:text-foreground"
                        onClick={() => onCopyText(f.text!, f.file.name)}
                        aria-label={`Copy transcript for ${f.file.name}`}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    {!isLoading && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                        onClick={() => onRemoveFile(idx)}
                        aria-label={`Remove ${f.file.name}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}

            <p className="text-xs text-muted-foreground">
              Up to {MAX_BULK_FILES} files · 25&nbsp;MB each · processed one at a
              time. For songs, use Raw or Light cleanup for the truest lyrics.
            </p>

            <Button
              onClick={onTranscribeFiles}
              disabled={files.length === 0 || isLoading}
              className="w-full"
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Transcribing…
                </>
              ) : files.length > 1 ? (
                `Transcribe ${files.length} files`
              ) : (
                "Transcribe"
              )}
            </Button>
          </TabsContent>

          {/* URL */}
          <TabsContent value="url" className="mt-4 space-y-4">
            <div className="space-y-2">
              <Label
                htmlFor="audio-url"
                className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
              >
                Direct audio URL
              </Label>
              <Input
                id="audio-url"
                placeholder="https://example.com/audio.mp3"
                value={url}
                onChange={(e) => onUrlChange(e.target.value)}
                disabled={isLoading}
                className="h-10 bg-background shadow-sm"
              />
              <p className="text-xs leading-relaxed text-muted-foreground">
                Direct file links only (mp3, wav, m4a…). YouTube links aren't
                supported — download the audio first, then use Upload.
              </p>
            </div>
            <Button
              onClick={onTranscribeUrl}
              disabled={!url || isLoading}
              className="w-full"
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Transcribing…
                </>
              ) : (
                "Transcribe URL"
              )}
            </Button>
          </TabsContent>

          {/* RECORD */}
          <TabsContent value="record" className="mt-4 space-y-4">
            <div className="space-y-3 rounded-xl border border-border/60 bg-muted/20 px-4 py-6 text-center">
              <div
                className={cn(
                  "mx-auto flex h-14 w-14 items-center justify-center rounded-full",
                  isRecording
                    ? "bg-destructive/10 text-destructive"
                    : "bg-primary/10 text-primary",
                )}
              >
                <Mic className={cn("h-6 w-6", isRecording && "animate-pulse")} />
              </div>
              <p className="text-sm text-muted-foreground">
                {isRecording
                  ? "Recording… click stop when you're done."
                  : "Record straight from your microphone (up to 10 minutes)."}
              </p>
            </div>
            <Button
              onClick={onToggleRecord}
              disabled={isLoading && !isRecording}
              variant={isRecording ? "destructive" : "default"}
              size="lg"
              className="w-full"
            >
              {isLoading && !isRecording ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Transcribing…
                </>
              ) : isRecording ? (
                <>
                  <Mic className="mr-2 h-4 w-4 animate-pulse" /> Stop recording
                </>
              ) : (
                <>
                  <Mic className="mr-2 h-4 w-4" /> Start recording
                </>
              )}
            </Button>
          </TabsContent>
        </Tabs>

        {/* Output style — shared across every source */}
        <div className="space-y-2 border-t border-border/40 pt-5">
          <Label
            htmlFor="format-mode"
            className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
          >
            Output style
          </Label>
          <Select
            value={formatMode}
            onValueChange={(v) => onFormatModeChange(v as FormatMode)}
            disabled={isLoading}
          >
            <SelectTrigger id="format-mode" className="h-10 bg-background shadow-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className={cn("v2-theme", isDark && "dark")}>
              {FORMAT_MODES.map((f) => (
                <SelectItem key={f.value} value={f.value}>
                  {f.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {selectedFormat && (
            <p className="text-xs leading-relaxed text-muted-foreground">
              {selectedFormat.hint}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
