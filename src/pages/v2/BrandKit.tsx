import { useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { ArrowLeft, ArrowRight, Moon, Package, Sun } from "lucide-react";
import { getFunctionAuthHeaders } from "@/lib/functionAuth";
import { downloadImage } from "@/lib/image-utils";
import { extractContentPolicyError } from "@/utils/contentPolicyError";
import { ContactForm } from "@/components/v2/brand-kit/ContactForm";
import { AssetsSection } from "@/components/v2/brand-kit/AssetsSection";
import { ContentPolicyDialog } from "@/components/v2/brand-kit/ContentPolicyDialog";
import {
  ASSET_CATEGORIES,
  BRAND_ASSETS,
  buildPrompt,
} from "@/components/v2/brand-kit/constants";
import type {
  BrandAsset,
  ContactDetails,
  GeneratedAsset,
} from "@/components/v2/brand-kit/types";

import "@fontsource/outfit";
import "@fontsource/geist-mono";
import "@/styles/v2-theme.css";

// Fixed preview heights per section (portrait letterhead gets more room).
const PREVIEW_HEIGHTS: Record<string, string> = {
  "Business Cards": "h-44 sm:h-48",
  Letterhead: "h-72 sm:h-96",
  "Social Media": "h-44 sm:h-48",
};

export default function BrandKit() {
  const [searchParams] = useSearchParams();
  const logoUrl = searchParams.get("logo");
  const companyName = searchParams.get("companyName") || "";
  const tagline = searchParams.get("tagline") || "";

  // Theme (shared with the rest of v2 via the `v2_dark` localStorage key).
  const [isDark, setIsDark] = useState(
    () => localStorage.getItem("v2_dark") === "true",
  );
  useEffect(() => {
    localStorage.setItem("v2_dark", String(isDark));
  }, [isDark]);

  const [showForm, setShowForm] = useState(true);
  const [contactDetails, setContactDetails] = useState<ContactDetails>({
    name: "",
    email: "",
    website: "",
    address: "",
    phone: "",
  });
  const [assets, setAssets] = useState<GeneratedAsset[]>(
    BRAND_ASSETS.map((asset): GeneratedAsset => ({
      name: asset.name,
      url: null,
      status: "pending",
      category: asset.category,
      pixelWidth: asset.pixelWidth,
      pixelHeight: asset.pixelHeight,
    })),
  );
  const [contentPolicyError, setContentPolicyError] = useState<{
    isOpen: boolean;
    explanation: string;
  } | null>(null);

  const handleFieldChange = (field: keyof ContactDetails, value: string) => {
    setContactDetails((prev) => ({ ...prev, [field]: value }));
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();

    if (!contactDetails.name.trim()) {
      toast.error("Please enter your name");
      return;
    }
    if (!contactDetails.email.trim()) {
      toast.error("Please enter your email");
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(contactDetails.email)) {
      toast.error("Please enter a valid email address");
      return;
    }

    setShowForm(false);
  };

  const generateAsset = async (asset: BrandAsset) => {
    if (!logoUrl) throw new Error("No logo provided");

    const prompt = buildPrompt(asset, { companyName, tagline, contactDetails });

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated");

    const { data, error } = await supabase.functions.invoke("edit-image", {
      body: {
        imageUrl: logoUrl,
        prompt,
        width: asset.pixelWidth,
        height: asset.pixelHeight,
      },
      headers: await getFunctionAuthHeaders(),
    });

    if (error) throw error;
    return data.imageUrl as string;
  };

  useEffect(() => {
    if (!logoUrl) return;
    if (showForm) return;

    const generateAllAssets = async () => {
      for (let i = 0; i < BRAND_ASSETS.length; i++) {
        const asset = BRAND_ASSETS[i];

        setAssets((prev) =>
          prev.map((a, idx) =>
            idx === i ? { ...a, status: "generating" as const } : a,
          ),
        );

        try {
          const imageUrl = await generateAsset(asset);
          setAssets((prev) =>
            prev.map((a, idx) =>
              idx === i
                ? { ...a, url: imageUrl, status: "complete" as const }
                : a,
            ),
          );
        } catch (error) {
          console.error(`Failed to generate ${asset.name}:`, error);

          const policyError = await extractContentPolicyError(error);
          if (policyError) {
            setContentPolicyError({
              isOpen: true,
              explanation: policyError.explanation,
            });
          }

          setAssets((prev) =>
            prev.map((a, idx) =>
              idx === i ? { ...a, status: "error" as const } : a,
            ),
          );
        }
      }

      toast.success("All brand assets generated!");
    };

    generateAllAssets();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [logoUrl, companyName, tagline, showForm]);

  const handleDownload = async (
    assetName: string,
    url: string,
    format: "png" | "jpg",
  ) => {
    try {
      const filename = assetName.toLowerCase().replace(/\s+/g, "-");
      await downloadImage(url, filename, format);
      toast.success(`Asset downloaded as ${format.toUpperCase()}!`);
    } catch (error) {
      console.error("Download error:", error);
      toast.error("Failed to download asset");
    }
  };

  const completedCount = assets.filter((a) => a.status === "complete").length;
  const totalCount = assets.length;
  const progress = Math.round((completedCount / totalCount) * 100);

  const brandChip = companyName ? (
    <div className="inline-flex items-center gap-2 rounded-full border border-border bg-muted/50 px-4 py-1.5 text-sm">
      <span className="font-semibold text-foreground">{companyName}</span>
      {tagline && (
        <>
          <span className="h-1 w-1 rounded-full bg-muted-foreground" />
          <span className="text-muted-foreground">{tagline}</span>
        </>
      )}
    </div>
  ) : null;

  return (
    <div
      className={cn(
        "v2-theme flex min-h-[100dvh] flex-col bg-background font-sans text-foreground antialiased selection:bg-primary/20",
        isDark && "dark",
      )}
    >
      <header className="sticky top-0 z-30 border-b border-border/50 bg-background/80 px-4 py-4 backdrop-blur-md sm:px-6">
        <div className="mx-auto flex max-w-6xl items-center gap-4">
          <Button
            variant="ghost"
            size="sm"
            asChild
            className="-ml-2 shrink-0 text-muted-foreground hover:text-foreground"
          >
            <Link to="/v2/tools" aria-label="Back to Tools">
              <ArrowLeft />
              <span className="hidden sm:inline">Back to Tools</span>
            </Link>
          </Button>
          <div className="h-6 w-px bg-border/60" aria-hidden="true" />
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary shadow-sm">
              <Package className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-xl font-bold leading-tight tracking-tight text-foreground">
                Brand Kit
              </h1>
              <p className="hidden text-xs font-medium text-muted-foreground sm:block">
                Turn your logo into a full set of branded assets
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsDark((d) => !d)}
            className="ml-auto shrink-0 text-muted-foreground hover:text-foreground"
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
          >
            {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </Button>
        </div>
      </header>

      <main className="flex-1 px-4 py-8 sm:px-6">
        <div className="mx-auto max-w-6xl">
          {!logoUrl ? (
            // No logo -> give a clear next step instead of a dead end.
            <div className="mx-auto max-w-md pt-8 text-center">
              <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 text-primary">
                <Package className="h-7 w-7" />
              </div>
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                Start with a logo
              </h2>
              <p className="mt-2 text-muted-foreground">
                The Brand Kit turns your logo into business cards, letterhead, and
                social media assets. Generate a logo first, then come back to build
                your kit.
              </p>
              <Button asChild size="lg" className="mt-6">
                <Link to="/v2/tools/logo-generator">
                  Go to Logo Generator
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          ) : showForm ? (
            // Phase 1: collect contact details.
            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
              <div className="lg:col-span-7">
                {brandChip && <div className="mb-6">{brandChip}</div>}
                <ContactForm
                  contactDetails={contactDetails}
                  onChange={handleFieldChange}
                  onSubmit={handleFormSubmit}
                />
              </div>
              <div className="space-y-6 lg:sticky lg:top-24 lg:col-span-5">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Your logo</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-center rounded-lg border border-border bg-white p-4">
                      <img
                        src={logoUrl}
                        alt="Your logo"
                        className="max-h-32 object-contain"
                      />
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">What you'll get</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {ASSET_CATEGORIES.map((category) => (
                      <div key={category}>
                        <p className="text-sm font-medium text-foreground">
                          {category}
                        </p>
                        <ul className="mt-1 space-y-0.5 text-sm text-muted-foreground">
                          {BRAND_ASSETS.filter(
                            (a) => a.category === category,
                          ).map((a) => (
                            <li key={a.name}>{a.name}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </div>
            </div>
          ) : (
            // Phase 2: generation progress + results.
            <div>
              <div className="mb-8">
                {brandChip && <div className="mb-5">{brandChip}</div>}
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="font-medium text-foreground">
                    {completedCount === totalCount
                      ? "All assets ready"
                      : `Generating your brand kit... ${completedCount} of ${totalCount} ready`}
                  </span>
                  <span className="text-muted-foreground">{progress}%</span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-500"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>

              <div className="space-y-10">
                <AssetsSection
                  title="Business Cards"
                  assets={assets.filter((a) => a.category === "Business Cards")}
                  previewHeightClass={PREVIEW_HEIGHTS["Business Cards"]}
                  onDownload={handleDownload}
                />
                <AssetsSection
                  title="Letterhead"
                  assets={assets.filter((a) => a.category === "Letterhead")}
                  previewHeightClass={PREVIEW_HEIGHTS["Letterhead"]}
                  onDownload={handleDownload}
                />
                <AssetsSection
                  title="Social Media"
                  assets={assets.filter((a) => a.category === "Social Media")}
                  previewHeightClass={PREVIEW_HEIGHTS["Social Media"]}
                  onDownload={handleDownload}
                  gridClassName="sm:grid-cols-2 lg:grid-cols-3"
                />
              </div>
            </div>
          )}
        </div>
      </main>

      <ContentPolicyDialog
        isOpen={contentPolicyError?.isOpen || false}
        onClose={() => setContentPolicyError(null)}
        explanation={contentPolicyError?.explanation || ""}
        isDark={isDark}
      />
    </div>
  );
}
