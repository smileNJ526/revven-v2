import { BookOpen, Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

/**
 * v2 port of the Book Cover Generator preview panel
 * (extracted from src/pages/BookCoverGenerator.tsx).
 *
 * Strict behavior parity: shows generated image with PNG/JPG download
 * buttons, or an empty/generating placeholder. Results region carries an
 * aria-live label for accessibility. Restyle only — v2 semantic tokens.
 *
 * NOTE: the <img src> is the verbatim generated image URL/data URL returned
 * by the edge function; kept as-is (output data, not UI chrome).
 */

interface V2BookCoverPreviewProps {
  generatedImage: string | null;
  isGenerating: boolean;
  title: string;
  onDownload: (format: "png" | "jpg") => void;
}

export function V2BookCoverPreview({
  generatedImage,
  isGenerating,
  title,
  onDownload,
}: V2BookCoverPreviewProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Preview</CardTitle>
        <CardDescription>
          Your generated book cover will appear here
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div
          role="region"
          aria-label="Generated book cover"
          aria-live="polite"
          aria-busy={isGenerating}
        >
          {generatedImage ? (
            <div className="space-y-4">
              <div className="relative overflow-hidden rounded-sm bg-muted/20">
                <img
                  src={generatedImage}
                  alt={`Book cover for ${title}`}
                  className="h-auto w-full"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={() => onDownload("png")}
                  variant="outline"
                  className="flex-1 gap-2"
                >
                  <Download className="h-4 w-4" aria-hidden />
                  PNG
                </Button>
                <Button
                  onClick={() => onDownload("jpg")}
                  variant="outline"
                  className="flex-1 gap-2"
                >
                  <Download className="h-4 w-4" aria-hidden />
                  JPG
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex h-96 items-center justify-center rounded-sm border-2 border-dashed border-muted-foreground/20">
              <div className="space-y-2 text-center">
                <BookOpen
                  className="mx-auto h-16 w-16 text-muted-foreground/50"
                  aria-hidden
                />
                <p className="text-muted-foreground">
                  {isGenerating
                    ? "Generating your book cover..."
                    : "Fill in the details and click Generate"}
                </p>
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
