/**
 * @file Tests (brand-kit): the edit-image prompt builder + asset catalog.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import { describe, expect, it } from "vitest";
import {
  ASSET_CATEGORIES,
  BRAND_ASSETS,
  buildPrompt,
} from "@/v2/features/brand-kit/constants";
import type { BrandAsset, ContactDetails } from "@/v2/features/brand-kit/types";

const contact: ContactDetails = {
  name: "Jane Doe",
  email: "jane@example.com",
  phone: "+1 555 1234",
  website: "www.example.com",
  address: "123 Main St",
};

function assetByName(name: string): BrandAsset {
  const asset = BRAND_ASSETS.find((candidate) => candidate.name === name);
  if (asset === undefined) {
    throw new Error(`Missing test fixture asset: ${name}`);
  }
  return asset;
}

describe("BRAND_ASSETS", () => {
  it("covers every declared category", () => {
    const categories = new Set(BRAND_ASSETS.map((asset) => asset.category));
    for (const category of ASSET_CATEGORIES) {
      expect(categories.has(category)).toBe(true);
    }
  });
});

describe("buildPrompt", () => {
  it("includes contact info, brand, and tagline for print assets", () => {
    const prompt = buildPrompt(assetByName("Standard Business Card"), {
      companyName: "Acme",
      tagline: "We build things",
      contactDetails: contact,
    });
    expect(prompt).toContain("Standard Business Card");
    expect(prompt).toContain('Brand name: "Acme"');
    expect(prompt).toContain('Tagline: "We build things"');
    expect(prompt).toContain("jane@example.com | +1 555 1234");
    expect(prompt).toContain("1050x600px");
  });

  it("omits blank contact fields from the joined contact info", () => {
    const prompt = buildPrompt(assetByName("Standard Business Card"), {
      companyName: "",
      tagline: "",
      contactDetails: { name: "Solo", email: "", phone: "", website: "", address: "" },
    });
    expect(prompt).toContain("Contact information: Solo");
    expect(prompt).not.toContain("Brand name");
    expect(prompt).not.toContain(" | ");
  });

  it("uses a logo-only prompt for the profile picture", () => {
    const prompt = buildPrompt(assetByName("Social Media Profile Picture"), {
      companyName: "Acme",
      tagline: "",
      contactDetails: contact,
    });
    expect(prompt).toContain("Use ONLY the logo provided");
    expect(prompt).not.toContain("jane@example.com");
  });

  it("keeps contact info out of the social banner prompt", () => {
    const prompt = buildPrompt(assetByName("Social Media Header/Banner"), {
      companyName: "Acme",
      tagline: "Tag",
      contactDetails: contact,
    });
    expect(prompt).toContain("social media header/banner");
    expect(prompt).toContain("NO contact information");
    expect(prompt).not.toContain("jane@example.com");
  });
});
