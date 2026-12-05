/**
 * @file Brand Kit asset catalog + edit-image prompt builder.
 * @layer feature:brand-kit (data)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * The asset set (names, dimensions, sections) and prompt wording are carried
 * over verbatim from the original Brand Kit so generated output is unchanged.
 */
import type { BrandAsset, ContactDetails } from "./types";

/** Every brand asset generated, in generation order. */
export const BRAND_ASSETS: readonly BrandAsset[] = [
  { name: "Standard Business Card", width: 3.5, height: 2, unit: "inches", pixelWidth: 1050, pixelHeight: 600, category: "Business Cards" },
  { name: "European Business Card", width: 85, height: 55, unit: "mm", pixelWidth: 1004, pixelHeight: 649, category: "Business Cards" },
  { name: "US Letter Letterhead", width: 8.5, height: 11, unit: "inches", pixelWidth: 2550, pixelHeight: 3300, category: "Letterhead" },
  { name: "A4 Letterhead", width: 210, height: 297, unit: "mm", pixelWidth: 2480, pixelHeight: 3508, category: "Letterhead" },
  { name: "Social Media Profile Picture", width: 1024, height: 1024, unit: "px", pixelWidth: 1024, pixelHeight: 1024, category: "Social Media" },
  { name: "Social Media Header/Banner", width: 1920, height: 1080, unit: "px", pixelWidth: 1920, pixelHeight: 1080, category: "Social Media" },
];

/** Section render order for the results view. */
export const ASSET_CATEGORIES = ["Business Cards", "Letterhead", "Social Media"] as const;

/** Contextual brand info woven into each generation prompt. */
export interface PromptContext {
  /** Brand/company name (optional — pass "" when unset). */
  readonly companyName: string;
  /** Brand tagline (optional — pass ""). */
  readonly tagline: string;
  /** Contact details printed on cards/letterhead. */
  readonly contactDetails: ContactDetails;
}

/**
 * Builds the exact edit-image prompt for `asset` given the brand context.
 * Wording matches the original Brand Kit; contact info uses an ASCII " | "
 * separator to keep the codebase ASCII-only.
 */
export function buildPrompt(asset: BrandAsset, ctx: PromptContext): string {
  const { companyName, tagline, contactDetails } = ctx;

  if (asset.category === "Social Media") {
    if (asset.name.includes("Profile")) {
      return `Create a clean, professional social media profile picture.
Use ONLY the logo provided - no text, no contact information, no additional elements.
The logo should be centered and optimized for profile picture display.
Clean, simple background that makes the logo stand out.
Design must be ${asset.width.toString()}${asset.unit} x ${asset.height.toString()}${asset.unit} (${asset.pixelWidth.toString()}x${asset.pixelHeight.toString()}px).`;
    }

    return `Create a professional social media header/banner design.
${companyName ? `Brand name: "${companyName}"` : ""}
${tagline ? `Tagline: "${tagline}"` : ""}

Feature the logo prominently with modern design elements.
Clean, professional layout that works across all social media platforms.
NO contact information - focus on branding and visual appeal.
Design must be ${asset.width.toString()}${asset.unit} x ${asset.height.toString()}${asset.unit} (${asset.pixelWidth.toString()}x${asset.pixelHeight.toString()}px).`;
  }

  const contactInfo = [
    contactDetails.name,
    contactDetails.email,
    contactDetails.phone,
    contactDetails.website,
    contactDetails.address,
  ]
    .filter(Boolean)
    .join(" | ");

  return `Create a professional ${asset.name} design for a brand.
${companyName ? `Brand name: "${companyName}"` : ""}
${tagline ? `Tagline: "${tagline}"` : ""}
${contactInfo ? `Contact information: ${contactInfo}` : ""}

The design should be clean, professional, and ready to use. Include the logo prominently.
Include the contact information in an elegant, readable way.
Design must be ${asset.width.toString()}${asset.unit} x ${asset.height.toString()}${asset.unit} (${asset.pixelWidth.toString()}x${asset.pixelHeight.toString()}px).
Use a modern, professional layout with proper spacing and typography.`;
}
