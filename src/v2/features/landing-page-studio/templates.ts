/**
 * @file Landing Page Studio template catalog (relocated from v1 `@/data`).
 * @layer feature:landing-page-studio (data)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Pure, dependency-free data: the eight starter templates offered in the
 * design step. Copied verbatim from the v1 tool so the same ids, colors, and
 * conversion-rate copy carry over. The template `id` is what persists on a
 * project's `template_id` column and drives the auto-applied brand colors.
 */

/** A selectable landing-page template. */
export interface LandingPageTemplate {
  /** Stable id persisted on the project's `template_id`. */
  readonly id: string;
  /** Display name. */
  readonly name: string;
  /** Visual style label (also used as a gallery filter). */
  readonly style: string;
  /** Industries this template suits (used as a gallery filter). */
  readonly industry: readonly string[];
  /** Marketing copy: average conversion rate, e.g. "22%". */
  readonly conversionRate: string;
  /** Thumbnail image path. */
  readonly thumbnailUrl: string;
  /** Section slugs the template renders, in order. */
  readonly sections: readonly string[];
  /** Colors auto-applied when "Use Template Defaults" is on. */
  readonly defaultColors: {
    readonly primary: string;
    readonly secondary: string;
  };
  /** One-line description for the gallery card. */
  readonly description: string;
}

/** Every template offered in the design step, in display order. */
export const LANDING_PAGE_TEMPLATES: readonly LandingPageTemplate[] = [
  {
    id: "apex",
    name: "Apex",
    style: "Bold",
    industry: ["SaaS", "Startup", "Tech"],
    conversionRate: "22%",
    thumbnailUrl: "/template-thumbnails/apex.jpg",
    sections: ["hero", "benefits", "social-proof", "features", "faq", "final-cta"],
    defaultColors: { primary: "#1a1a1a", secondary: "#f59e0b" },
    description: "Bold, dark theme with gradient hero and modern design",
  },
  {
    id: "clarity",
    name: "Clarity",
    style: "Minimal",
    industry: ["Consulting", "Coaching", "Professional Services"],
    conversionRate: "19%",
    thumbnailUrl: "/template-thumbnails/clarity.jpg",
    sections: ["hero", "benefits", "social-proof", "features", "faq", "final-cta"],
    defaultColors: { primary: "#2563eb", secondary: "#64748b" },
    description: "Minimal design with white space and clean typography",
  },
  {
    id: "impact",
    name: "Impact",
    style: "Corporate",
    industry: ["Financial Services", "Corporate", "Legal"],
    conversionRate: "20%",
    thumbnailUrl: "/template-thumbnails/impact.jpg",
    sections: ["hero", "benefits", "social-proof", "features", "faq", "final-cta"],
    defaultColors: { primary: "#1e40af", secondary: "#0ea5e9" },
    description: "Professional corporate design with blue tones",
  },
  {
    id: "momentum",
    name: "Momentum",
    style: "Modern",
    industry: ["Agency", "Creative", "Marketing"],
    conversionRate: "24%",
    thumbnailUrl: "/template-thumbnails/momentum.jpg",
    sections: ["hero", "benefits", "social-proof", "features", "faq", "final-cta"],
    defaultColors: { primary: "#ec4899", secondary: "#8b5cf6" },
    description: "Modern design with animations and bright colors",
  },
  {
    id: "trust",
    name: "Trust",
    style: "Professional",
    industry: ["Health & Wellness", "Local Services", "Real Estate"],
    conversionRate: "21%",
    thumbnailUrl: "/template-thumbnails/trust.jpg",
    sections: ["hero", "benefits", "social-proof", "features", "faq", "final-cta"],
    defaultColors: { primary: "#059669", secondary: "#14b8a6" },
    description: "Trust-focused design for professional services",
  },
  {
    id: "convert",
    name: "Convert",
    style: "E-commerce",
    industry: ["E-commerce", "Retail", "Product"],
    conversionRate: "26%",
    thumbnailUrl: "/template-thumbnails/convert.jpg",
    sections: ["hero", "benefits", "social-proof", "features", "faq", "final-cta"],
    defaultColors: { primary: "#dc2626", secondary: "#f97316" },
    description: "E-commerce optimized with product showcase",
  },
  {
    id: "authority",
    name: "Authority",
    style: "Expert",
    industry: ["Coaching", "Consulting", "Education"],
    conversionRate: "23%",
    thumbnailUrl: "/template-thumbnails/authority.jpg",
    sections: ["hero", "benefits", "social-proof", "features", "faq", "final-cta"],
    defaultColors: { primary: "#7c3aed", secondary: "#a78bfa" },
    description: "Expert positioning with testimonial focus",
  },
  {
    id: "velocity",
    name: "Velocity",
    style: "Startup",
    industry: ["SaaS", "Startup", "Tech"],
    conversionRate: "25%",
    thumbnailUrl: "/template-thumbnails/velocity.jpg",
    sections: ["hero", "benefits", "social-proof", "features", "faq", "final-cta"],
    defaultColors: { primary: "#0891b2", secondary: "#06b6d4" },
    description: "Startup style with feature-focused layout",
  },
];

/** Finds a template by id, or returns undefined when unknown. */
export function findTemplate(id: string): LandingPageTemplate | undefined {
  return LANDING_PAGE_TEMPLATES.find((template) => template.id === id);
}
