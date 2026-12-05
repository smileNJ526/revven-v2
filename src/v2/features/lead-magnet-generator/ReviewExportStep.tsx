/**
 * @file Review & export step — branding, preview/JSON, PDF export, funnel.
 * @layer feature:lead-magnet-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: collects branding, toggles between the rendered preview and
 * raw JSON, and exposes save / PDF-export / funnel-generation actions. All side
 * effects flow up via callbacks; the page owns persistence + generation.
 */
import {
  ArrowDownTrayIcon,
  BookmarkIcon,
  CheckCircleIcon,
  RocketLaunchIcon,
} from "@heroicons/react/24/outline";
import { useState, type ReactElement } from "react";
import type { BrandingInfo, StructuredLeadMagnetContent } from "./api";
import { LeadMagnetPreview } from "./LeadMagnetPreview";

/** A partial update to the branding info. */
export type BrandingPatch = Partial<BrandingInfo>;

/** Props for {@link ReviewExportStep}. */
export interface ReviewExportStepProps {
  /** The generated content. */
  content: StructuredLeadMagnetContent;
  /** The cover image (data URL or hosted URL), or empty. */
  coverImage: string;
  /** The branding info. */
  branding: BrandingInfo;
  /** The target language code. */
  languageCode: string;
  /** True while the project is saving. */
  isSaving: boolean;
  /** The linked landing-page id, or null when no funnel exists yet. */
  landingPageId: string | null;
  /** True while a funnel is generating. */
  isGeneratingFunnel: boolean;
  /** A funnel generation error message, or null. */
  funnelError: string | null;
  /** Applies a branding update. */
  onBrandingChange: (patch: BrandingPatch) => void;
  /** Saves the project. */
  onSave: () => void;
  /** Exports the lead magnet to PDF. */
  onExportPdf: () => void;
  /** Generates the optional matching landing page. */
  onGenerateFunnel: () => void;
  /** Returns to the title step. */
  onBack: () => void;
}

type ViewMode = "preview" | "json";

const CARD_CLASS = "flex flex-col gap-5 rounded-lg border bg-card p-6 text-card-foreground";
const FIELD_CLASS =
  "mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Renders the review, branding, export, and funnel step. */
export function ReviewExportStep({
  content,
  coverImage,
  branding,
  languageCode,
  isSaving,
  landingPageId,
  isGeneratingFunnel,
  funnelError,
  onBrandingChange,
  onSave,
  onExportPdf,
  onGenerateFunnel,
  onBack,
}: ReviewExportStepProps): ReactElement {
  const [viewMode, setViewMode] = useState<ViewMode>("preview");

  return (
    <div className="flex flex-col gap-5">
      <section className={CARD_CLASS} aria-label="Branding & export">
        <div>
          <h2 className="text-lg font-semibold">Review &amp; brand</h2>
          <p className="text-sm text-muted-foreground">
            Add your branding, then preview and export your lead magnet.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="lm-business" className="block text-sm font-medium text-foreground">
              Business name
            </label>
            <input
              id="lm-business"
              value={branding.businessName}
              onChange={(event) => {
                onBrandingChange({ businessName: event.target.value });
              }}
              placeholder="Shown on the cover and footer"
              className={FIELD_CLASS}
            />
          </div>
          <div>
            <label htmlFor="lm-branding" className="block text-sm font-medium text-foreground">
              Additional branding notes
            </label>
            <input
              id="lm-branding"
              value={branding.additionalBranding}
              onChange={(event) => {
                onBrandingChange({ additionalBranding: event.target.value });
              }}
              placeholder="Tagline, website, etc."
              className={FIELD_CLASS}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t pt-4">
          <button
            type="button"
            onClick={onSave}
            disabled={isSaving}
            className="inline-flex items-center gap-2 rounded-md border border-input bg-background px-4 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
          >
            <BookmarkIcon className="h-4 w-4" aria-hidden="true" />
            {isSaving ? "Saving…" : "Save"}
          </button>
          <button
            type="button"
            onClick={onExportPdf}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowDownTrayIcon className="h-4 w-4" aria-hidden="true" />
            Download PDF
          </button>
          <div className="ms-auto inline-flex rounded-md border border-input bg-background p-0.5" role="tablist" aria-label="Preview mode">
            {(["preview", "json"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                role="tab"
                aria-selected={viewMode === mode}
                onClick={() => {
                  setViewMode(mode);
                }}
                className={`rounded px-3 py-1 text-sm font-medium capitalize transition-colors ${
                  viewMode === mode ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
      </section>

      {viewMode === "preview" ? (
        <LeadMagnetPreview
          content={content}
          coverImage={coverImage}
          businessName={branding.businessName}
          languageCode={languageCode}
        />
      ) : (
        <pre className="overflow-auto rounded-lg border bg-muted/40 p-4 text-xs text-foreground">
          {JSON.stringify(content, null, 2)}
        </pre>
      )}

      <section className={CARD_CLASS} aria-label="Complete your funnel">
        <div className="flex items-start gap-3">
          <RocketLaunchIcon className="mt-0.5 h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
          <div>
            <h2 className="text-lg font-semibold">Complete your funnel</h2>
            <p className="text-sm text-muted-foreground">
              Generate a matching landing page to capture leads for this magnet.
            </p>
          </div>
        </div>

        {funnelError !== null && (
          <p className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive" role="alert">
            {funnelError}
          </p>
        )}

        {landingPageId !== null ? (
          <p className="inline-flex items-center gap-2 rounded-md bg-primary/5 px-3 py-2 text-sm font-medium text-primary">
            <CheckCircleIcon className="h-5 w-5" aria-hidden="true" />
            Landing page created — find it in Landing Page Studio.
          </p>
        ) : (
          <button
            type="button"
            onClick={onGenerateFunnel}
            disabled={isGeneratingFunnel}
            className="inline-flex w-fit items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RocketLaunchIcon className="h-4 w-4" aria-hidden="true" />
            {isGeneratingFunnel ? "Generating landing page…" : "Generate matching landing page"}
          </button>
        )}
      </section>

      <div className="flex justify-between">
        <button
          type="button"
          onClick={onBack}
          className="rounded-md border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Back
        </button>
      </div>
    </div>
  );
}
