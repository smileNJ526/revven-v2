import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Check, Download, Loader2, Wand2 } from "lucide-react";
import type { DownloadFormat } from "./types";

interface MorphPreviewProps {
  uploadedImage: string | null;
  transformedImage: string | null;
  isTransforming: boolean;
  outputSaved: boolean;
  activeStyleName: string | null;
  onDownload: (format: DownloadFormat) => void;
}

export function MorphPreview({
  uploadedImage,
  transformedImage,
  isTransforming,
  outputSaved,
  activeStyleName,
  onDownload,
}: MorphPreviewProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Result</CardTitle>
        <CardDescription>
          {transformedImage
            ? "Your transformed photo"
            : "Your transformed photo will appear here"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {transformedImage ? (
          <div className="space-y-4">
            <div className="overflow-hidden rounded-lg border border-border bg-muted">
              <img
                src={transformedImage}
                alt="Transformed selfie"
                className="h-auto w-full"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button onClick={() => onDownload("png")}>
                <Download className="mr-2 h-4 w-4" />
                Download PNG
              </Button>
              <Button variant="outline" onClick={() => onDownload("jpg")}>
                <Download className="mr-2 h-4 w-4" />
                Download JPG
              </Button>
            </div>
            {outputSaved && (
              <p className="flex items-center justify-center gap-1.5 text-sm text-primary">
                <Check className="h-4 w-4" />
                Saved to Library
              </p>
            )}
          </div>
        ) : isTransforming ? (
          <div className="flex min-h-[360px] flex-col items-center justify-center gap-4 rounded-lg border border-border text-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="max-w-xs text-sm text-muted-foreground">
              {activeStyleName
                ? `Transforming your photo into ${activeStyleName}...`
                : "Transforming your photo..."}
            </p>
          </div>
        ) : (
          <div className="flex min-h-[360px] flex-col items-center justify-center gap-4 rounded-lg border border-dashed border-border px-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Wand2 className="h-7 w-7" />
            </div>
            <div className="space-y-1">
              <p className="font-medium text-foreground">
                {uploadedImage
                  ? "Pick a style to transform your photo"
                  : "Your transformation will appear here"}
              </p>
              <p className="mx-auto max-w-xs text-sm text-muted-foreground">
                {uploadedImage
                  ? "Choose any style from the list and we'll morph your selfie."
                  : "Upload a selfie, then pick a style to see the magic."}
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
