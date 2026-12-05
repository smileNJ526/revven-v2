import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Download, Loader2, PenTool } from "lucide-react";
import type { VectorResult } from "./types";

interface VectorPreviewProps {
  loading: boolean;
  result: VectorResult | null;
  onDownload: () => void;
}

export function VectorPreview({
  loading,
  result,
  onDownload,
}: VectorPreviewProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Result</CardTitle>
        <CardDescription>Your generated SVG vector</CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex aspect-square flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-border bg-muted/30 text-muted-foreground">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm">Creating your vector...</p>
          </div>
        ) : !result ? (
          <div className="flex aspect-square flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-muted/30 px-4 text-center text-muted-foreground">
            <PenTool className="h-10 w-10 opacity-50" />
            <p className="text-sm">Your vector will appear here</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg border border-border bg-white">
              <img
                src={result.url}
                alt="Generated vector"
                className="max-h-full max-w-full object-contain"
              />
            </div>
            <Button onClick={onDownload} variant="outline" className="w-full">
              <Download className="mr-2 h-4 w-4" />
              Download SVG
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
