/**
 * @file Logo Generator static options + default form state.
 * @layer feature:logo-generator (data)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Pure, dependency-light constants shared by the form and the page. The hex
 * values in COLOR_PRESETS are logo color DATA sent to the generator (and
 * rendered as actual swatches), not theme styling, so they are literal.
 */
import type { LogoInput } from "./api";

/** A selectable value with a display label. */
export interface Option {
  /** Value stored in form state and sent to the edge function. */
  readonly value: string;
  /** Human-readable label. */
  readonly label: string;
}

/** A style option with a short description shown under the label. */
export interface StyleOption extends Option {
  /** One-line description of the style. */
  readonly description: string;
}

/** Industries offered in the industry dropdown. */
export const INDUSTRIES: readonly string[] = [
  "Technology",
  "Fashion",
  "Food & Beverage",
  "Healthcare",
  "Finance",
  "Real Estate",
  "Education",
  "Entertainment",
  "Sports",
  "Non-Profit",
  "E-commerce",
  "Professional Services",
  "Creative Agency",
  "Artificial Intelligence",
  "Other",
];

/** Visual style options for the mark. */
export const STYLES: readonly StyleOption[] = [
  { value: "minimalist", label: "Minimalist & Clean", description: "Simple, elegant, timeless" },
  { value: "modern", label: "Modern & Tech", description: "Contemporary, innovative" },
  { value: "vintage", label: "Vintage & Classic", description: "Retro, nostalgic" },
  { value: "bold", label: "Bold & Dramatic", description: "Strong, impactful" },
  { value: "playful", label: "Playful & Fun", description: "Energetic, friendly" },
  { value: "luxury", label: "Luxury & Elegant", description: "Premium, sophisticated" },
  { value: "abstract", label: "Abstract & Artistic", description: "Creative, unique" },
  { value: "geometric", label: "Geometric & Structured", description: "Precise, mathematical" },
  { value: "organic", label: "Organic & Natural", description: "Flowing, nature-inspired" },
  { value: "professional", label: "Professional & Corporate", description: "Trustworthy, formal" },
];

/** Logo type options (text / icon / combination). */
export const ICON_STYLES: readonly StyleOption[] = [
  { value: "text", label: "Text-Based", description: "Typography-focused" },
  { value: "icon", label: "Icon-Based", description: "Symbol/icon only" },
  { value: "combination", label: "Combination", description: "Icon + text" },
];

/** Output aspect ratio options. */
export const ASPECT_RATIOS: readonly Option[] = [
  { value: "1:1", label: "1:1 Square" },
  { value: "16:9", label: "16:9 Horizontal" },
  { value: "9:16", label: "9:16 Vertical" },
];

/** Number-of-variations options (value stored as a string in the select). */
export const VARIATION_OPTIONS: readonly Option[] = [
  { value: "1", label: "1 Logo" },
  { value: "3", label: "3 Variations" },
];

/** The initial state of the logo brief form. */
export const DEFAULT_LOGO_INPUT: LogoInput = {
  companyName: "",
  industry: "",
  tagline: "",
  style: "",
  primaryColor: "#000000",
  secondaryColor: "",
  aiPickColors: true,
  iconStyle: "combination",
  additionalDetails: "",
  aspectRatio: "1:1",
  variationCount: 1,
  useAIEnhancement: true,
};
