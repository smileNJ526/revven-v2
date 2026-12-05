import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Download,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Wand2,
} from "lucide-react";
import type { GeneratedLogo } from "./types";

interface LogoPreviewProps {
  logos: GeneratedLogo[];
  isGenerating: boolean;
  variationCount: number;
  onDownload: (url: string, index: number, format: "png" | "svg") => void;
  onRegenerate: () => void;
  onEditInCreator: (url: string) => void;
  onCreateBrandKit: (url: string) => void;
}

export function LogoPreview({
  logos,
  isGenerating,
  variationCount,
  onDownload,
  onRegenerate,
  onEditInCreator,
  onCreateBrandKit,
}: LogoPreviewProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Preview</CardTitle>
        <CardDescription>
          {logos.length > 0
            ? `${logos.length} logo${logos.length > 1 ? "s" : ""} generated`
            : "Your logos will appear here"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isGenerating ? (
          <div className="flex h-64 flex-col items-center justify-center gap-4 rounded-lg bg-muted/50 p-8 text-center">
            <Loader2 className="h-12 w-12 animate-spin text-primary" />
            <div className="space-y-1.5">
              <p className="font-medium text-foreground">Creating your logo...</p>
              <p className="text-sm text-muted-foreground">
                {variationCount > 1
                  ? `Generating ${variationCount} professional variations`
                  : "Generating a high-quality logo with AI"}
              </p>
              <p className="text-xs text-muted-foreground">
                This may take 10-20 seconds
              </p>
            </div>
          </div>
        ) : logos.length === 0 ? (
          <div className="flex h-64 items-center justify-center rounded-lg border border-dashed border-border/70 bg-muted/30 px-4 text-center">
            <p className="text-sm text-muted-foreground">
              Fill in the form and select Generate Logo to create your
              professional logo.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {logos.map((logo, index) => (
              <div key={index} className="space-y-3">
                <div className="flex max-h-96 items-center justify-center rounded-lg border border-border bg-white p-4">
                  <img
                    src={logo.png}
                    alt={`Generated logo ${index + 1}`}
                    className="max-h-80 max-w-full object-contain"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onDownload(logo.png, index, "png")}
                      className="flex-1"
                    >
                      <Download className="mr-2 h-4 w-4" />
                      PNG
                    </Button>
                    {logo.svg && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onDownload(logo.svg!, index, "svg")}
                        className="flex-1"
                      >
                        <Download className="mr-2 h-4 w-4" />
                        SVG
                      </Button>
                    )}
                  </div>
                  {logos.length === 1 && (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={onRegenerate}
                        className="w-full"
                      >
                        <RefreshCw className="mr-2 h-4 w-4" />
                        Regenerate
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onEditInCreator(logo.png)}
                        className="w-full"
                      >
                        <ImageIcon className="mr-2 h-4 w-4" />
                        Edit in Creator
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => onCreateBrandKit(logo.png)}
                        className="w-full"
                      >
                        <Wand2 className="mr-2 h-4 w-4" />
                        Create Complete Brand Kit
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
