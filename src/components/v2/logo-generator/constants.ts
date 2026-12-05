import type { LogoFormState } from "./types";

export const INDUSTRIES = [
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

export interface StyleOption {
  value: string;
  label: string;
  description: string;
}

export const STYLES: StyleOption[] = [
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

export const ICON_STYLES: StyleOption[] = [
  { value: "text", label: "Text-Based", description: "Typography-focused" },
  { value: "icon", label: "Icon-Based", description: "Symbol/icon only" },
  { value: "combination", label: "Combination", description: "Icon + text" },
];

// These hex values are logo color DATA sent to the generator (and rendered as
// the actual swatch color), not theme styling -- so they are intentionally
// literal rather than theme tokens.
export const COLOR_PRESETS: Record<string, string | string[]> = {
  Technology: ["#0066FF", "#00D4FF", "#6366F1"],
  Finance: "#1E3A8A",
  Healthcare: ["#10B981", "#3B82F6"],
  "Food & Beverage": ["#EF4444", "#F97316", "#84CC16"],
  Fashion: ["#000000", "#EC4899"],
};

export const ASPECT_RATIOS = [
  { value: "1:1", label: "1:1 Square" },
  { value: "16:9", label: "16:9 Horizontal" },
  { value: "9:16", label: "9:16 Vertical" },
];

export const VARIATION_OPTIONS = [
  { value: 1, label: "1 Logo" },
  { value: 3, label: "3 Variations" },
];

export const DEFAULT_LOGO_FORM: LogoFormState = {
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
