import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Copy, Download, FileText, Loader2, AudioLines } from "lucide-react";

interface TranscriptCardProps {
  transcription: string;
  onTranscriptionChange: (value: string) => void;
  isLoading: boolean;
  onCopy: () => void;
  onDownload: () => void;
}

export function TranscriptCard({
  transcription,
  onTranscriptionChange,
  isLoading,
  onCopy,
  onDownload,
}: TranscriptCardProps) {
  const wordCount = transcription.trim()
    ? transcription.trim().split(/\s+/).length
    : 0;

  return (
    <div className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/40 bg-muted/30 px-5 py-4">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold tracking-wide text-foreground">
            Transcript
          </h2>
          {wordCount > 0 && (
            <span className="text-xs text-muted-foreground">
              · {wordCount.toLocaleString()} words
            </span>
          )}
        </div>
        {transcription && (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={onCopy}
              className="h-8 bg-background"
            >
              <Copy className="mr-1.5 h-3.5 w-3.5" /> Copy
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={onDownload}
              className="h-8 bg-background"
            >
              <Download className="mr-1.5 h-3.5 w-3.5" /> Download
            </Button>
          </div>
        )}
      </div>

      <div className="p-5 sm:p-6">
        {transcription ? (
          <Textarea
            value={transcription}
            onChange={(e) => onTranscriptionChange(e.target.value)}
            className="min-h-[320px] resize-y bg-background text-sm leading-relaxed"
            placeholder="Transcription will appear here…"
          />
        ) : isLoading ? (
          <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-foreground">
                Transcribing your audio…
              </p>
              <p className="text-xs text-muted-foreground">
                This can take a moment for longer files.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border/70 bg-muted/10 px-6 py-20 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <AudioLines className="h-7 w-7" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">
                Your transcript will appear here
              </p>
              <p className="mx-auto max-w-xs text-xs text-muted-foreground">
                Add an audio file, URL, or recording on the left, then hit
                Transcribe.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
