/**
 * @file Landing Page Studio static option lists + form defaults.
 * @layer feature:landing-page-studio (data)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Pure, dependency-light constants shared by the wizard forms and the page: the
 * option lists for every select, the CTA button radius map, and the defaults
 * used to seed a fresh project. Mirrors the v1 tool's choices exactly so the
 * edge function receives the same values.
 */
import type { BrandSettings, BusinessInfo } from "./api";

/** Industries offered in the business-info step, in display order. */
export const INDUSTRIES: readonly string[] = [
  "Real Estate",
  "Coaching",
  "SaaS",
  "Local Services",
  "E-commerce",
  "Agency",
  "Artificial Intelligence",
  "Consulting",
  "Health & Wellness",
  "Financial Services",
  "Other",
];

/** Landing-page goals offered in the business-info step, in display order. */
export const LANDING_PAGE_GOALS: readonly string[] = [
  "Lead Generation",
  "Webinar Registration",
  "Product Launch",
  "Free Consultation",
  "Download Lead Magnet",
  "Book Appointment",
  "Request Quote",
];

/** Font styles offered in the brand step, in display order. */
export const FONT_STYLES: readonly string[] = [
  "Modern Sans",
  "Classic Serif",
  "Bold Display",
  "Clean Minimal",
];

/** A CTA button style option with its preview corner-radius class. */
export interface ButtonStyleOption {
  /** Value persisted to `cta_button_style`. */
  readonly value: string;
  /** Human-readable label. */
  readonly label: string;
  /** Tailwind radius class used to preview the button. */
  readonly radiusClass: string;
}

/**
 * CTA button styles offered in the brand step. Radii mirror the exported HTML:
 * `pill` → fully round, `sharp` → square, everything else → medium.
 */
export const BUTTON_STYLES: readonly ButtonStyleOption[] = [
  { value: "rounded", label: "Rounded", radiusClass: "rounded-md" },
  { value: "sharp", label: "Sharp", radiusClass: "rounded-none" },
  { value: "pill", label: "Pill", radiusClass: "rounded-full" },
  { value: "soft", label: "Soft", radiusClass: "rounded-md" },
];

/** Layout density options for the brand step's slider, from tight to airy. */
export const LAYOUT_DENSITIES: readonly string[] = ["Compact", "Balanced", "Spacious"];

/** Default template selected for a fresh project. */
export const DEFAULT_TEMPLATE_ID = "apex";

/** The starting business info for a brand-new project. */
export const DEFAULT_BUSINESS_INFO: BusinessInfo = {
  businessName: "",
  industry: "",
  landingPageGoal: "",
  targetAudience: "",
  mainOffer: "",
  websiteUrl: "",
  logoUrl: "",
};

/** The starting brand settings for a brand-new project (matches template "apex"). */
export const DEFAULT_BRAND_SETTINGS: BrandSettings = {
  primaryColor: "#1a1a1a",
  secondaryColor: "#f59e0b",
  fontStyle: "Modern Sans",
  layoutDensity: "Balanced",
  ctaButtonStyle: "rounded",
};

/** Resolves a CTA button style's radius class, falling back to medium. */
export function radiusClassFor(ctaButtonStyle: string): string {
  return BUTTON_STYLES.find((style) => style.value === ctaButtonStyle)?.radiusClass ?? "rounded-md";
}

/** Maps a font-style label to a CSS font-family stack (inline preview + export). */
export function fontFamilyFor(fontStyle: string): string {
  switch (fontStyle) {
    case "Classic Serif":
      return "Georgia, 'Times New Roman', serif";
    case "Bold Display":
      return "'Arial Black', 'Helvetica Neue', sans-serif";
    case "Clean Minimal":
      return "'Helvetica Neue', Arial, sans-serif";
    default:
      return "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
  }
}

/** Maps a CTA button style to a CSS border-radius (inline preview + export). */
export function cssRadiusFor(ctaButtonStyle: string): string {
  switch (ctaButtonStyle) {
    case "sharp":
      return "0";
    case "pill":
      return "9999px";
    case "soft":
      return "6px";
    default:
      return "8px";
  }
}
