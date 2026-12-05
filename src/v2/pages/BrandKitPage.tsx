/**
 * @file Brand Kit tool page: contact form → sequential asset generation → results.
 * @layer pages
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Composition page: it reads the logo/brand from the URL, owns the batch
 * generation lifecycle (one edit-image call per asset via the generate
 * mutation), and renders the no-logo / form / results states plus the
 * content-policy dialog. Auth is enforced by the route's RequireAuth wrapper.
 */
import { ArchiveBoxIcon, ArrowRightIcon } from "@heroicons/react/24/outline";
import { useState, type ReactElement } from "react";
import { Link, useSearchParams } from "react-router";
import { V2_BASE } from "@/v2/api/basePath";
import { ApiError } from "@/v2/api/errors";
import { notify } from "@/v2/components/notifications/notify";
import { downloadImage } from "@/shared/image-utils";
import { AssetsSection } from "@/v2/features/brand-kit/AssetsSection";
import { ContactForm } from "@/v2/features/brand-kit/ContactForm";
import { ContentPolicyDialog } from "@/v2/features/brand-kit/ContentPolicyDialog";
import {
  ASSET_CATEGORIES,
  BRAND_ASSETS,
  buildPrompt,
} from "@/v2/features/brand-kit/constants";
import { CONTENT_POLICY_CODE } from "@/v2/features/brand-kit/api";
import { useGenerateBrandAsset } from "@/v2/features/brand-kit/useBrandKit";
import type {
  ContactDetails,
  DownloadFormat,
  GeneratedAsset,
} from "@/v2/features/brand-kit/types";

// Fixed preview heights per section (portrait letterhead gets more room).
const BUSINESS_CARD_HEIGHT = "h-44 sm:h-48";
const LETTERHEAD_HEIGHT = "h-72 sm:h-96";
const SOCIAL_HEIGHT = "h-44 sm:h-48";

/** Builds the initial pending view-model from the static asset catalog. */
function initialAssets(): GeneratedAsset[] {
  return BRAND_ASSETS.map((asset) => ({
    name: asset.name,
    url: null,
    status: "pending",
    category: asset.category,
    pixelWidth: asset.pixelWidth,
    pixelHeight: asset.pixelHeight,
  }));
}

/** Renders the Brand Kit generator (no-logo / form / results states). */
export function BrandKitPage(): ReactElement {
  const [searchParams] = useSearchParams();
  const logoUrl = searchParams.get("logo");
  const companyName = searchParams.get("companyName") ?? "";
  const tagline = searchParams.get("tagline") ?? "";

  const generate = useGenerateBrandAsset();
  const [phase, setPhase] = useState<"form" | "results">("form");
  const [assets, setAssets] = useState<GeneratedAsset[]>(initialAssets);
  const [policyExplanation, setPolicyExplanation] = useState<string | null>(null);

  function setAssetStatus(index: number, patch: Partial<GeneratedAsset>): void {
    setAssets((prev) => prev.map((asset, idx) => (idx === index ? { ...asset, ...patch } : asset)));
  }

  async function runGeneration(details: ContactDetails): Promise<void> {
    if (logoUrl === null) {
      return;
    }
    setPhase("results");
    setAssets(initialAssets());

    for (let i = 0; i < BRAND_ASSETS.length; i++) {
      const asset = BRAND_ASSETS[i];
      if (asset === undefined) {
        continue;
      }
      setAssetStatus(i, { status: "generating" });
      try {
        const prompt = buildPrompt(asset, { companyName, tagline, contactDetails: details });
        const url = await generate.mutateAsync({
          logoUrl,
          prompt,
          width: asset.pixelWidth,
          height: asset.pixelHeight,
        });
        setAssetStatus(i, { url, status: "complete" });
      } catch (error) {
        if (error instanceof ApiError && error.code === CONTENT_POLICY_CODE) {
          setPolicyExplanation(error.message);
        }
        setAssetStatus(i, { status: "error" });
      }
    }

    notify.success("Brand kit generation finished");
  }

  function handleGenerate(details: ContactDetails): void {
    void runGeneration(details);
  }

  async function handleDownload(
    assetName: string,
    url: string,
    format: DownloadFormat,
  ): Promise<void> {
    try {
      const filename = assetName.toLowerCase().replace(/\s+/g, "-");
      // Kernel signature is downloadImage(imageUrl, filename, format).
      await downloadImage(url, filename, format);
      notify.success(`Asset downloaded as ${format.toUpperCase()}`);
    } catch {
      notify.danger("Failed to download asset", {
        description: "Please try again.",
      });
    }
  }

  const completedCount = assets.filter((asset) => asset.status === "complete").length;
  const totalCount = assets.length;
  const progress = Math.round((completedCount / totalCount) * 100);

  const brandChip =
    companyName !== "" ? (
      <div className="inline-flex items-center gap-2 rounded-full border bg-muted/50 px-4 py-1.5 text-sm">
        <span className="font-semibold text-foreground">{companyName}</span>
        {tagline !== "" ? (
          <>
            <span aria-hidden="true" className="h-1 w-1 rounded-full bg-muted-foreground" />
            <span className="text-muted-foreground">{tagline}</span>
          </>
        ) : null}
      </div>
    ) : null;

  return (
    <section className="flex flex-col gap-6 py-8" aria-labelledby="bk-heading">
      <header className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <ArchiveBoxIcon className="h-6 w-6" />
        </span>
        <div>
          <h1 id="bk-heading" className="text-2xl font-semibold tracking-tight">
            Brand Kit
          </h1>
          <p className="text-muted-foreground">
            Turn your logo into a full set of branded assets.
          </p>
        </div>
      </header>

      {logoUrl === null ? (
        <div className="mx-auto max-w-md py-8 text-center">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <ArchiveBoxIcon className="h-7 w-7" />
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Start with a logo</h2>
          <p className="mt-2 text-muted-foreground">
            The Brand Kit turns your logo into business cards, letterhead, and social
            media assets. Generate a logo first, then come back to build your kit.
          </p>
          <Link
            to={`${V2_BASE}/tools`}
            className="mt-6 inline-flex items-center justify-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Go to Tools
            <ArrowRightIcon aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>
      ) : phase === "form" ? (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-7">
            {brandChip !== null ? <div className="mb-6">{brandChip}</div> : null}
            <ContactForm isPending={generate.isPending} onGenerate={handleGenerate} />
          </div>
          <div className="flex flex-col gap-6 lg:sticky lg:top-24 lg:col-span-5">
            <div className="rounded-lg border bg-card p-6 text-card-foreground">
              <h2 className="text-base font-semibold">Your logo</h2>
              <div className="mt-4 flex items-center justify-center rounded-lg border bg-white p-4">
                <img src={logoUrl} alt="Your logo" className="max-h-32 object-contain" />
              </div>
            </div>
            <div className="rounded-lg border bg-card p-6 text-card-foreground">
              <h2 className="text-base font-semibold">What you&apos;ll get</h2>
              <div className="mt-4 flex flex-col gap-3">
                {ASSET_CATEGORIES.map((category) => (
                  <div key={category}>
                    <p className="text-sm font-medium text-foreground">{category}</p>
                    <ul className="mt-1 space-y-0.5 text-sm text-muted-foreground">
                      {BRAND_ASSETS.filter((asset) => asset.category === category).map((asset) => (
                        <li key={asset.name}>{asset.name}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div>
          <div className="mb-8">
            {brandChip !== null ? <div className="mb-5">{brandChip}</div> : null}
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="font-medium text-foreground">
                {completedCount === totalCount
                  ? "All assets ready"
                  : `Generating your brand kit… ${completedCount.toString()} of ${totalCount.toString()} ready`}
              </span>
              <span className="text-muted-foreground">{progress}%</span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all duration-500"
                style={{ width: `${progress.toString()}%` }}
              />
            </div>
          </div>

          <div className="flex flex-col gap-10">
            <AssetsSection
              title="Business Cards"
              assets={assets.filter((asset) => asset.category === "Business Cards")}
              previewHeightClass={BUSINESS_CARD_HEIGHT}
              onDownload={(name, url, format) => {
                void handleDownload(name, url, format);
              }}
            />
            <AssetsSection
              title="Letterhead"
              assets={assets.filter((asset) => asset.category === "Letterhead")}
              previewHeightClass={LETTERHEAD_HEIGHT}
              onDownload={(name, url, format) => {
                void handleDownload(name, url, format);
              }}
            />
            <AssetsSection
              title="Social Media"
              assets={assets.filter((asset) => asset.category === "Social Media")}
              previewHeightClass={SOCIAL_HEIGHT}
              gridClassName="sm:grid-cols-2 lg:grid-cols-3"
              onDownload={(name, url, format) => {
                void handleDownload(name, url, format);
              }}
            />
          </div>
        </div>
      )}

      <ContentPolicyDialog
        isOpen={policyExplanation !== null}
        explanation={policyExplanation ?? ""}
        onClose={() => {
          setPolicyExplanation(null);
        }}
      />
    </section>
  );
}
