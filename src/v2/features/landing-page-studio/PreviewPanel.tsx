/**
 * @file Landing Page Studio live preview — presentational.
 * @layer feature:landing-page-studio (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it renders a scaled, read-only preview of the generated copy
 * using the brand colors, font, and CTA shape, with a desktop/mobile viewport
 * toggle (local UI state). It intentionally omits any lead-capture form — the
 * studio never wires one up. Shows a placeholder until copy exists.
 */
import { ComputerDesktopIcon, DevicePhoneMobileIcon } from "@heroicons/react/24/outline";
import { useState, type CSSProperties, type ReactElement } from "react";
import type { BrandSettings, GeneratedCopy } from "./api";
import { cssRadiusFor, fontFamilyFor } from "./constants";

/** Props for {@link PreviewPanel}. */
export interface PreviewPanelProps {
  /** The AI copy to preview, or undefined before generation. */
  copy: GeneratedCopy | undefined;
  /** Colors, font, and CTA shape applied to the preview. */
  brandSettings: BrandSettings;
  /** Business name used as a fallback hero headline. */
  businessName: string;
}

/** Read-only, brand-styled preview with a desktop/mobile toggle. */
export function PreviewPanel({ copy, brandSettings, businessName }: PreviewPanelProps): ReactElement {
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");

  if (copy === undefined) {
    return (
      <div className="rounded-lg border bg-card p-10 text-center text-sm text-muted-foreground">
        Your live preview will appear here once you generate copy.
      </div>
    );
  }

  const ctaStyle: CSSProperties = {
    backgroundColor: brandSettings.secondaryColor,
    borderRadius: cssRadiusFor(brandSettings.ctaButtonStyle),
  };
  const heroStyle: CSSProperties = { backgroundColor: brandSettings.primaryColor };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-end gap-1" role="group" aria-label="Preview viewport">
        <button
          type="button"
          aria-pressed={viewport === "desktop"}
          onClick={() => {
            setViewport("desktop");
          }}
          className={
            viewport === "desktop"
              ? "inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
              : "inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
          }
        >
          <ComputerDesktopIcon className="h-4 w-4" aria-hidden="true" />
          Desktop
        </button>
        <button
          type="button"
          aria-pressed={viewport === "mobile"}
          onClick={() => {
            setViewport("mobile");
          }}
          className={
            viewport === "mobile"
              ? "inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
              : "inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
          }
        >
          <DevicePhoneMobileIcon className="h-4 w-4" aria-hidden="true" />
          Mobile
        </button>
      </div>

      <div className="overflow-hidden rounded-lg border bg-muted p-4">
        <div
          data-testid="lps-preview-frame"
          className={
            viewport === "mobile"
              ? "mx-auto w-full max-w-[375px] overflow-hidden rounded-lg bg-white text-neutral-900 shadow-sm"
              : "mx-auto w-full overflow-hidden rounded-lg bg-white text-neutral-900 shadow-sm"
          }
          style={{ fontFamily: fontFamilyFor(brandSettings.fontStyle) }}
        >
          <section className="px-6 py-12 text-center text-white" style={heroStyle}>
            <h2 className="text-2xl font-bold">{copy.hero?.headline ?? businessName}</h2>
            {copy.hero?.subheadline !== undefined && copy.hero.subheadline !== "" && (
              <p className="mx-auto mt-2 max-w-md text-sm opacity-90">{copy.hero.subheadline}</p>
            )}
            <span
              className="mt-4 inline-flex px-5 py-2.5 text-sm font-semibold text-white"
              style={ctaStyle}
            >
              {copy.hero?.ctaText ?? "Get Started"}
            </span>
          </section>

          {copy.benefits !== undefined && copy.benefits.items.length > 0 && (
            <section className="px-6 py-8">
              <h3 className="text-center text-lg font-semibold">{copy.benefits.headline}</h3>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {copy.benefits.items.slice(0, 4).map((item, index) => (
                  <div key={index} className="rounded-md bg-neutral-100 p-3">
                    <p className="text-sm font-semibold">{item.title}</p>
                    <p className="mt-1 text-xs text-neutral-600">{item.description}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {copy.socialProof !== undefined && copy.socialProof.testimonials.length > 0 && (
            <section className="bg-neutral-50 px-6 py-8">
              <h3 className="text-center text-lg font-semibold">{copy.socialProof.headline}</h3>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {copy.socialProof.testimonials.slice(0, 2).map((item, index) => (
                  <blockquote key={index} className="rounded-md bg-white p-3 shadow-sm">
                    <p className="text-xs italic text-neutral-700">&ldquo;{item.quote}&rdquo;</p>
                    <footer className="mt-2 text-xs font-semibold" style={{ color: brandSettings.primaryColor }}>
                      {item.name}, {item.title}
                    </footer>
                  </blockquote>
                ))}
              </div>
            </section>
          )}

          {copy.features !== undefined && copy.features.items.length > 0 && (
            <section className="px-6 py-8">
              <h3 className="text-center text-lg font-semibold">{copy.features.headline}</h3>
              <ul className="mt-4 space-y-2">
                {copy.features.items.slice(0, 4).map((item, index) => (
                  <li key={index} className="text-sm">
                    <span className="font-semibold">{item.title}</span>
                    <span className="text-neutral-600"> — {item.description}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {copy.faq !== undefined && copy.faq.items.length > 0 && (
            <section className="bg-neutral-50 px-6 py-8">
              <h3 className="text-center text-lg font-semibold">{copy.faq.headline}</h3>
              <dl className="mt-4 space-y-3">
                {copy.faq.items.slice(0, 3).map((item, index) => (
                  <div key={index}>
                    <dt className="text-sm font-semibold">{item.question}</dt>
                    <dd className="mt-0.5 text-xs text-neutral-600">{item.answer}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          <section className="px-6 py-12 text-center text-white" style={heroStyle}>
            <h3 className="text-xl font-bold">{copy.finalCta?.headline ?? "Ready to get started?"}</h3>
            {copy.finalCta?.urgencyText !== undefined && copy.finalCta.urgencyText !== "" && (
              <p className="mt-1 text-sm font-semibold" style={{ color: brandSettings.secondaryColor }}>
                {copy.finalCta.urgencyText}
              </p>
            )}
            <span
              className="mt-4 inline-flex px-5 py-2.5 text-sm font-semibold text-white"
              style={ctaStyle}
            >
              {copy.finalCta?.ctaText ?? "Get Started"}
            </span>
          </section>
        </div>
      </div>
    </div>
  );
}
