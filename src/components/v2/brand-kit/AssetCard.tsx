import { Download, ImageOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { GeneratedAsset } from "./types";

interface AssetCardProps {
  asset: GeneratedAsset;
  previewHeightClass: string;
  onDownload: (assetName: string, url: string, format: "png" | "jpg") => void;
}

export function AssetCard({
  asset,
  previewHeightClass,
  onDownload,
}: AssetCardProps) {
  const frameClass = cn(
    "flex items-center justify-center rounded-lg border",
    previewHeightClass,
  );

  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{asset.name}</CardTitle>
        <p className="text-xs font-medium text-muted-foreground">
          {asset.pixelWidth} x {asset.pixelHeight} px
        </p>
      </CardHeader>
      <CardContent>
        {asset.status === "pending" && (
          <div className={cn(frameClass, "border-border bg-muted/60")}>
            <p className="text-sm text-muted-foreground">Waiting to start...</p>
          </div>
        )}

        {asset.status === "generating" && (
          <div className={cn(frameClass, "flex-col gap-3 border-border bg-muted/60")}>
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Generating...</p>
          </div>
        )}

        {asset.status === "complete" && asset.url && (
          <div className="space-y-3">
            <div className={cn(frameClass, "overflow-hidden border-border bg-white p-3")}>
              <img
                src={asset.url}
                alt={asset.name}
                className="max-h-full max-w-full object-contain"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onDownload(asset.name, asset.url!, "png")}
              >
                <Download className="mr-2 h-4 w-4" />
                PNG
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onDownload(asset.name, asset.url!, "jpg")}
              >
                <Download className="mr-2 h-4 w-4" />
                JPG
              </Button>
            </div>
          </div>
        )}

        {asset.status === "error" && (
          <div
            className={cn(
              frameClass,
              "flex-col gap-2 border-destructive/30 bg-destructive/10 px-4 text-center",
            )}
          >
            <ImageOff className="h-6 w-6 text-destructive" />
            <p className="text-sm font-medium text-destructive">
              Couldn't generate this asset
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
