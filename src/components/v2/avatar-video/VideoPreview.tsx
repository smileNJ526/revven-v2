import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Check, Clapperboard, Download, Loader2, Save } from "lucide-react";
import VideoPlayer from "@/components/VideoPlayer";

interface VideoPreviewProps {
  videoUrl: string | null;
  isGenerating: boolean;
  statusMessage: string;
  videoSaved: boolean;
  onDownload: () => void;
  onSaveToLibrary: () => void;
}

export function VideoPreview({
  videoUrl,
  isGenerating,
  statusMessage,
  videoSaved,
  onDownload,
  onSaveToLibrary,
}: VideoPreviewProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Result</CardTitle>
        <CardDescription>
          {videoUrl
            ? "Your avatar video"
            : "Your avatar video will appear here"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {videoUrl ? (
          <div className="space-y-4">
            <div className="overflow-hidden rounded-lg border border-border bg-black">
              <VideoPlayer
                src={videoUrl}
                filename="avatar-video"
                className="h-full w-full"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={onDownload}>
                <Download className="mr-2 h-4 w-4" />
                Download
              </Button>
              <Button onClick={onSaveToLibrary} disabled={videoSaved}>
                {videoSaved ? (
                  <>
                    <Check className="mr-2 h-4 w-4" />
                    Saved
                  </>
                ) : (
                  <>
                    <Save className="mr-2 h-4 w-4" />
                    Save to Library
                  </>
                )}
              </Button>
            </div>
            {videoSaved && (
              <p className="flex items-center justify-center gap-1.5 text-sm text-primary">
                <Check className="h-4 w-4" />
                Saved to Library
              </p>
            )}
          </div>
        ) : isGenerating ? (
          <div className="flex min-h-[360px] flex-col items-center justify-center gap-4 rounded-lg border border-border text-center">
            <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
              <Loader2 className="h-7 w-7 animate-spin text-primary" />
              <span className="absolute inset-0 animate-ping rounded-full bg-primary/10" />
            </span>
            <p className="max-w-xs text-sm text-muted-foreground">
              {statusMessage || "Rendering your avatar..."}
            </p>
          </div>
        ) : (
          <div className="flex min-h-[360px] flex-col items-center justify-center gap-4 rounded-lg border border-dashed border-border px-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Clapperboard className="h-7 w-7" />
            </div>
            <div className="space-y-1">
              <p className="font-medium text-foreground">
                Your avatar video will appear here
              </p>
              <p className="mx-auto max-w-xs text-sm text-muted-foreground">
                Add a portrait and a script, then generate to see your talking
                avatar come to life.
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
