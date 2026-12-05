import type { BrandAsset, ContactDetails } from "./types";

// Exact asset set (names, dimensions, categories) carried over from the v1 tool.
export const BRAND_ASSETS: BrandAsset[] = [
  { name: "Standard Business Card", width: 3.5, height: 2, unit: "inches", pixelWidth: 1050, pixelHeight: 600, category: "Business Cards" },
  { name: "European Business Card", width: 85, height: 55, unit: "mm", pixelWidth: 1004, pixelHeight: 649, category: "Business Cards" },
  { name: "US Letter Letterhead", width: 8.5, height: 11, unit: "inches", pixelWidth: 2550, pixelHeight: 3300, category: "Letterhead" },
  { name: "A4 Letterhead", width: 210, height: 297, unit: "mm", pixelWidth: 2480, pixelHeight: 3508, category: "Letterhead" },
  { name: "Social Media Profile Picture", width: 1024, height: 1024, unit: "px", pixelWidth: 1024, pixelHeight: 1024, category: "Social Media" },
  { name: "Social Media Header/Banner", width: 1920, height: 1080, unit: "px", pixelWidth: 1920, pixelHeight: 1080, category: "Social Media" },
];

// Section render order for the results view.
export const ASSET_CATEGORIES = ["Business Cards", "Letterhead", "Social Media"] as const;

interface PromptContext {
  companyName: string;
  tagline: string;
  contactDetails: ContactDetails;
}

// Builds the exact edit-image prompt for a given asset. Wording is carried over
// verbatim from the v1 tool; the only change is the ASCII " | " separator for
// contact info (v1 used a non-ASCII bullet), keeping the codebase ASCII-only.
export function buildPrompt(asset: BrandAsset, ctx: PromptContext): string {
  const { companyName, tagline, contactDetails } = ctx;

  if (asset.category === "Social Media") {
    if (asset.name.includes("Profile")) {
      return `Create a clean, professional social media profile picture.
Use ONLY the logo provided - no text, no contact information, no additional elements.
The logo should be centered and optimized for profile picture display.
Clean, simple background that makes the logo stand out.
Design must be ${asset.width}${asset.unit} x ${asset.height}${asset.unit} (${asset.pixelWidth}x${asset.pixelHeight}px).`;
    }

    return `Create a professional social media header/banner design.
${companyName ? `Brand name: "${companyName}"` : ""}
${tagline ? `Tagline: "${tagline}"` : ""}

Feature the logo prominently with modern design elements.
Clean, professional layout that works across all social media platforms.
NO contact information - focus on branding and visual appeal.
Design must be ${asset.width}${asset.unit} x ${asset.height}${asset.unit} (${asset.pixelWidth}x${asset.pixelHeight}px).`;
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
Design must be ${asset.width}${asset.unit} x ${asset.height}${asset.unit} (${asset.pixelWidth}x${asset.pixelHeight}px).
Use a modern, professional layout with proper spacing and typography.`;
}
