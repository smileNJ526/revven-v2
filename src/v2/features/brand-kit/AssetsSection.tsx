/**
 * @file Brand Kit results section — a titled grid of asset cards.
 * @layer feature:brand-kit (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: groups a category's assets under a heading with a ready count.
 * Renders nothing when the category has no assets.
 */
import { type ReactElement } from "react";
import { cn } from "@/shared/utils";
import { AssetCard } from "./AssetCard";
import type { DownloadFormat, GeneratedAsset } from "./types";

/** Props for {@link AssetsSection}. */
export interface AssetsSectionProps {
  /** Section heading (the category name). */
  title: string;
  /** Assets in this section (already filtered by category). */
  assets: readonly GeneratedAsset[];
  /** Tailwind height class passed to each card's preview frame. */
  previewHeightClass: string;
  /** Download handler forwarded to each card. */
  onDownload: (assetName: string, url: string, format: DownloadFormat) => void;
  /** Grid column classes for the card grid. @defaultValue "sm:grid-cols-2" */
  gridClassName?: string;
}

/** Renders one titled section of asset cards, or null when empty. */
export function AssetsSection({
  title,
  assets,
  previewHeightClass,
  onDownload,
  gridClassName = "sm:grid-cols-2",
}: AssetsSectionProps): ReactElement | null {
  if (assets.length === 0) {
    return null;
  }

  const readyCount = assets.filter((asset) => asset.status === "complete").length;

  return (
    <section>
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight text-foreground">{title}</h2>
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
