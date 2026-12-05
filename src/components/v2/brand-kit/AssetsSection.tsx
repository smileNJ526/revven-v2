import { cn } from "@/lib/utils";
import { AssetCard } from "./AssetCard";
import type { GeneratedAsset } from "./types";

interface AssetsSectionProps {
  title: string;
  assets: GeneratedAsset[];
  previewHeightClass: string;
  onDownload: (assetName: string, url: string, format: "png" | "jpg") => void;
  gridClassName?: string;
}

export function AssetsSection({
  title,
  assets,
  previewHeightClass,
  onDownload,
  gridClassName = "sm:grid-cols-2",
}: AssetsSectionProps) {
  if (assets.length === 0) return null;

  const readyCount = assets.filter((a) => a.status === "complete").length;

  return (
    <section>
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight text-foreground">
          {title}
        </h2>
        <span className="text-xs font-medium text-muted-foreground">
          {readyCount}/{assets.length} ready
        </span>
      </div>
      <div className={cn("grid grid-cols-1 gap-4", gridClassName)}>
        {assets.map((asset) => (
          <AssetCard
            key={asset.name}
            asset={asset}
            previewHeightClass={previewHeightClass}
            onDownload={onDownload}
          />
        ))}
      </div>
    </section>
  );
}
