/**
 * @file Landing Page Studio section editor — presentational.
 * @layer feature:landing-page-studio (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: an accordion for tweaking the AI copy inline. It is fully
 * controlled — edits flow up through `onChange` and per-section regeneration is
 * delegated to `onRegenerateSection` (the page owns that mutation and reports
 * progress via `regeneratingSection`). Only sections present in `copy` render.
 */
import { ArrowPathIcon, ChevronDownIcon } from "@heroicons/react/24/outline";
import { useState, type ReactElement, type ReactNode } from "react";
import type { FinalCtaCopy, GeneratedCopy, HeroCopy } from "./api";

/** Props for {@link EditSectionsPanel}. */
export interface EditSectionsPanelProps {
  /** The AI copy being edited. */
  copy: GeneratedCopy;
  /** Called with the next copy on any inline edit. */
  onChange: (copy: GeneratedCopy) => void;
  /** Called with a section key to regenerate just that section. */
  onRegenerateSection: (section: string) => void;
  /** The section key currently regenerating, or null. */
  regeneratingSection: string | null;
}

const INPUT_CLASS =
  "mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const LABEL_CLASS = "block text-xs font-medium text-muted-foreground";

/** Accordion editor for the generated copy sections. */
export function EditSectionsPanel({
  copy,
  onChange,
  onRegenerateSection,
  regeneratingSection,
}: EditSectionsPanelProps): ReactElement {
  const [open, setOpen] = useState<string>("hero");

  function updateHero(patch: Partial<HeroCopy>): void {
    if (copy.hero === undefined) return;
    onChange({ ...copy, hero: { ...copy.hero, ...patch } });
  }
  function updateFinalCta(patch: Partial<FinalCtaCopy>): void {
    if (copy.finalCta === undefined) return;
    onChange({ ...copy, finalCta: { ...copy.finalCta, ...patch } });
  }
  function updateBenefitsHeadline(headline: string): void {
    if (copy.benefits === undefined) return;
    onChange({ ...copy, benefits: { ...copy.benefits, headline } });
  }
  function updateSocialProofHeadline(headline: string): void {
    if (copy.socialProof === undefined) return;
    onChange({ ...copy, socialProof: { ...copy.socialProof, headline } });
  }
  function updateFeaturesHeadline(headline: string): void {
    if (copy.features === undefined) return;
    onChange({ ...copy, features: { ...copy.features, headline } });
  }
  function updateFaqHeadline(headline: string): void {
    if (copy.faq === undefined) return;
    onChange({ ...copy, faq: { ...copy.faq, headline } });
  }

  function renderItem(key: string, label: string, present: boolean, body: ReactNode): ReactElement | null {
    if (!present) return null;
    const isOpen = open === key;
    const isRegenerating = regeneratingSection === key;
    return (
      <div className="overflow-hidden rounded-lg border bg-card text-card-foreground">
        <div className="flex items-center justify-between gap-2 px-4 py-3">
          <button
            type="button"
            onClick={() => {
              setOpen(isOpen ? "" : key);
            }}
            aria-expanded={isOpen}
            className="flex flex-1 items-center gap-2 text-left text-sm font-semibold focus-visible:outline-none"
          >
            <ChevronDownIcon
              className={isOpen ? "h-4 w-4 rotate-180 transition-transform" : "h-4 w-4 transition-transform"}
              aria-hidden="true"
            />
            {label}
          </button>
          <button
            type="button"
            onClick={() => {
              onRegenerateSection(key);
            }}
            disabled={isRegenerating}
            className="inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ArrowPathIcon
              className={isRegenerating ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"}
              aria-hidden="true"
            />
            {isRegenerating ? "Regenerating…" : "Regenerate"}
          </button>
        </div>
        {isOpen && <div className="flex flex-col gap-3 border-t px-4 py-4">{body}</div>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {renderItem(
        "hero",
        "Hero",
        copy.hero !== undefined,
        <>
          <div>
            <label htmlFor="lps-hero-headline" className={LABEL_CLASS}>
              Headline
            </label>
            <input
              id="lps-hero-headline"
              type="text"
              value={copy.hero?.headline ?? ""}
              onChange={(event) => {
                updateHero({ headline: event.target.value });
              }}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="lps-hero-subheadline" className={LABEL_CLASS}>
              Subheadline
            </label>
            <textarea
              id="lps-hero-subheadline"
              rows={2}
              value={copy.hero?.subheadline ?? ""}
              onChange={(event) => {
                updateHero({ subheadline: event.target.value });
              }}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="lps-hero-cta" className={LABEL_CLASS}>
              Button text
            </label>
            <input
              id="lps-hero-cta"
              type="text"
              value={copy.hero?.ctaText ?? ""}
              onChange={(event) => {
                updateHero({ ctaText: event.target.value });
              }}
              className={INPUT_CLASS}
            />
          </div>
        </>,
      )}

      {renderItem(
        "benefits",
        "Benefits",
        copy.benefits !== undefined,
        <div>
          <label htmlFor="lps-benefits-headline" className={LABEL_CLASS}>
            Section headline
          </label>
          <input
            id="lps-benefits-headline"
            type="text"
            value={copy.benefits?.headline ?? ""}
            onChange={(event) => {
              updateBenefitsHeadline(event.target.value);
            }}
            className={INPUT_CLASS}
          />
          <p className="mt-2 text-xs text-muted-foreground">
            {copy.benefits?.items.length ?? 0} benefit cards. Use Regenerate to refresh them.
          </p>
        </div>,
      )}

      {renderItem(
        "socialProof",
        "Social Proof",
        copy.socialProof !== undefined,
        <div>
          <label htmlFor="lps-social-headline" className={LABEL_CLASS}>
            Section headline
          </label>
          <input
            id="lps-social-headline"
            type="text"
            value={copy.socialProof?.headline ?? ""}
            onChange={(event) => {
              updateSocialProofHeadline(event.target.value);
            }}
            className={INPUT_CLASS}
          />
          <p className="mt-2 text-xs text-muted-foreground">
            {copy.socialProof?.testimonials.length ?? 0} testimonials.
          </p>
        </div>,
      )}

      {renderItem(
        "features",
        "Features",
        copy.features !== undefined,
        <div>
          <label htmlFor="lps-features-headline" className={LABEL_CLASS}>
            Section headline
          </label>
          <input
            id="lps-features-headline"
            type="text"
            value={copy.features?.headline ?? ""}
            onChange={(event) => {
              updateFeaturesHeadline(event.target.value);
            }}
            className={INPUT_CLASS}
          />
          <p className="mt-2 text-xs text-muted-foreground">
            {copy.features?.items.length ?? 0} feature rows.
          </p>
        </div>,
      )}

      {renderItem(
        "faq",
        "FAQ",
        copy.faq !== undefined,
        <div>
          <label htmlFor="lps-faq-headline" className={LABEL_CLASS}>
            Section headline
          </label>
          <input
            id="lps-faq-headline"
            type="text"
            value={copy.faq?.headline ?? ""}
            onChange={(event) => {
              updateFaqHeadline(event.target.value);
            }}
            className={INPUT_CLASS}
          />
          <p className="mt-2 text-xs text-muted-foreground">
            {copy.faq?.items.length ?? 0} questions.
          </p>
        </div>,
      )}

      {renderItem(
        "finalCta",
        "Final CTA",
        copy.finalCta !== undefined,
        <>
          <div>
            <label htmlFor="lps-final-headline" className={LABEL_CLASS}>
              Headline
            </label>
            <input
              id="lps-final-headline"
              type="text"
              value={copy.finalCta?.headline ?? ""}
              onChange={(event) => {
                updateFinalCta({ headline: event.target.value });
              }}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="lps-final-urgency" className={LABEL_CLASS}>
              Urgency text
            </label>
            <input
              id="lps-final-urgency"
              type="text"
              value={copy.finalCta?.urgencyText ?? ""}
              onChange={(event) => {
                updateFinalCta({ urgencyText: event.target.value });
              }}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="lps-final-cta" className={LABEL_CLASS}>
              Button text
            </label>
            <input
              id="lps-final-cta"
              type="text"
              value={copy.finalCta?.ctaText ?? ""}
              onChange={(event) => {
                updateFinalCta({ ctaText: event.target.value });
              }}
              className={INPUT_CLASS}
            />
          </div>
        </>,
      )}
    </div>
  );
}
