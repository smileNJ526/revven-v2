/**
 * @file Brand Kit asset card — presentational preview + download controls.
 * @layer feature:brand-kit (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: renders one asset for each generation status (pending,
 * generating, complete, error) and delegates downloads to the page via
 * `onDownload`. It never fetches or converts images itself.
 */
import {
  ArrowDownTrayIcon,
  ArrowPathIcon,
  PhotoIcon,
} from "@heroicons/react/24/outline";
import { type ReactElement } from "react";
import { cn } from "@/shared/utils";
import type { DownloadFormat, GeneratedAsset } from "./types";

/** Props for {@link AssetCard}. */
export interface AssetCardProps {
  /** The asset (with live status) to render. */
  asset: GeneratedAsset;
  /** Tailwind height class for the preview frame. */
  previewHeightClass: string;
  /** Called to download a completed asset in the chosen format. */
  onDownload: (assetName: string, url: string, format: DownloadFormat) => void;
}

/** A single asset tile whose body reflects the asset's generation status. */
export function AssetCard({
  asset,
  previewHeightClass,
  onDownload,
}: AssetCardProps): ReactElement {
  const frameClass = cn(
    "flex items-center justify-center rounded-lg border",
    previewHeightClass,
  );

  return (
    <div className="overflow-hidden rounded-lg border bg-card text-card-foreground">
      <div className="flex flex-col gap-0.5 p-4 pb-3">
        <h3 className="text-base font-semibold">{asset.name}</h3>
        <p className="text-xs font-medium text-muted-foreground">
          {asset.pixelWidth} x {asset.pixelHeight} px
        </p>
      </div>
      <div className="p-4 pt-0">
        {asset.status === "pending" ? (
          <div className={cn(frameClass, "border-border bg-muted/60")}>
            <p className="text-sm text-muted-foreground">Waiting to start…</p>
          </div>
        ) : null}

        {asset.status === "generating" ? (
          <div className={cn(frameClass, "flex-col gap-3 border-border bg-muted/60")}>
            <ArrowPathIcon aria-hidden="true" className="h-7 w-7 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Generating…</p>
          </div>
        ) : null}

        {asset.status === "complete" && asset.url !== null ? (
          <div className="flex flex-col gap-3">
            <div className={cn(frameClass, "overflow-hidden border-border bg-white p-3")}>
              <img
                src={asset.url}
                alt={asset.name}
                className="max-h-full max-w-full object-contain"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  if (asset.url !== null) {
                    onDownload(asset.name, asset.url, "png");
                  }
                }}
                className="inline-flex items-center justify-center gap-2 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ArrowDownTrayIcon aria-hidden="true" className="h-4 w-4" />
                PNG
              </button>
              <button
                type="button"
                onClick={() => {
                  if (asset.url !== null) {
                    onDownload(asset.name, asset.url, "jpg");
                  }
                }}
                className="inline-flex items-center justify-center gap-2 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ArrowDownTrayIcon aria-hidden="true" className="h-4 w-4" />
                JPG
              </button>
            </div>
          </div>
        ) : null}

        {asset.status === "error" ? (
          <div
            className={cn(
              frameClass,
              "flex-col gap-2 border-destructive/30 bg-destructive/10 px-4 text-center",
            )}
          >
            <PhotoIcon aria-hidden="true" className="h-6 w-6 text-destructive" />
            <p className="text-sm font-medium text-destructive">
              Couldn&apos;t generate this asset
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
