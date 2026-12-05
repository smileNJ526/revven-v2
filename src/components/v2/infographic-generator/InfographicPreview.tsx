import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Download, Image as ImageIcon, Loader2, RefreshCw } from "lucide-react";
import type { ProcessedContent } from "./types";

interface InfographicPreviewProps {
  generatedImage: string | null;
  processedContent: ProcessedContent | null;
  isProcessing: boolean;
  isGenerating: boolean;
  onRegenerate: () => void;
  onDownload: (format: "png" | "jpg") => void;
}

export function InfographicPreview({
  generatedImage,
  processedContent,
  isProcessing,
  isGenerating,
  onRegenerate,
  onDownload,
}: InfographicPreviewProps) {
  const busy = isProcessing || isGenerating;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Preview</CardTitle>
        <CardDescription>
          {generatedImage
            ? "Your generated infographic"
            : "Your infographic will appear here"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {generatedImage ? (
          <div className="space-y-4">
            <div className="overflow-hidden rounded-lg border border-border bg-muted">
              <img
                src={generatedImage}
                alt="Generated infographic"
                className="h-auto w-full"
              />
            </div>

            {processedContent && (
              <div className="space-y-2 rounded-lg bg-muted/50 p-4 text-sm">
                <div>
                  <span className="font-medium text-foreground">Headline:</span>{" "}
                  <span className="text-muted-foreground">
                    {processedContent.headline}
                  </span>
                </div>
                <div>
                  <span className="font-medium text-foreground">Type:</span>{" "}
                  <span className="text-muted-foreground">
                    {processedContent.contentType}
                  </span>
                </div>
                <div>
                  <span className="font-medium text-foreground">
                    Key points:
                  </span>
                  <ul className="mt-1 list-inside list-disc space-y-1 text-muted-foreground">
                    {processedContent.points.map((point, i) => (
                      <li key={i}>{point}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Button
                onClick={onRegenerate}
                disabled={isGenerating}
                variant="outline"
                className="w-full"
              >
                <RefreshCw className="mr-2 h-4 w-4" />
                Regenerate
              </Button>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  onClick={() => onDownload("png")}
                  disabled={isGenerating}
                  className="w-full"
                >
                  <Download className="mr-2 h-4 w-4" />
                  Download PNG
                </Button>
                <Button
                  onClick={() => onDownload("jpg")}
                  disabled={isGenerating}
                  variant="outline"
                  className="w-full"
                >
                  <Download className="mr-2 h-4 w-4" />
                  Download JPG
                </Button>
              </div>
            </div>
          </div>
        ) : busy ? (
          <div className="flex min-h-[360px] flex-col items-center justify-center gap-4 rounded-lg border border-border text-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">
              {isProcessing
                ? "Extracting the key points from your content..."
                : "Generating your infographic..."}
            </p>
          </div>
        ) : (
          <div className="flex min-h-[360px] flex-col items-center justify-center gap-4 rounded-lg border border-dashed border-border px-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <ImageIcon className="h-7 w-7" />
            </div>
            <div className="space-y-1">
              <p className="font-medium text-foreground">
                Your infographic will appear here
              </p>
              <p className="mx-auto max-w-xs text-sm text-muted-foreground">
                Add your content, pick a visual style and size, then generate to
                see your infographic.
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
