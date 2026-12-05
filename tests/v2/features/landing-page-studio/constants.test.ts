/**
 * @file Tests: Landing Page Studio constants + template helpers (pure functions).
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import { describe, expect, it } from "vitest";
import {
  BUTTON_STYLES,
  DEFAULT_BRAND_SETTINGS,
  DEFAULT_BUSINESS_INFO,
  DEFAULT_TEMPLATE_ID,
  cssRadiusFor,
  fontFamilyFor,
  radiusClassFor,
} from "@/v2/features/landing-page-studio/constants";
import { LANDING_PAGE_TEMPLATES, findTemplate } from "@/v2/features/landing-page-studio/templates";

describe("radiusClassFor", () => {
  it("maps every known button style and falls back to rounded-md", () => {
    for (const style of BUTTON_STYLES) {
      expect(radiusClassFor(style.value)).toBe(style.radiusClass);
    }
    expect(radiusClassFor("unknown")).toBe("rounded-md");
  });
});

describe("fontFamilyFor", () => {
  it("maps each font style and defaults to Inter", () => {
    expect(fontFamilyFor("Classic Serif")).toContain("Georgia");
    expect(fontFamilyFor("Bold Display")).toContain("Arial Black");
    expect(fontFamilyFor("Clean Minimal")).toContain("Helvetica Neue");
    expect(fontFamilyFor("Modern Sans")).toContain("Inter");
    expect(fontFamilyFor("something else")).toContain("Inter");
  });
});

describe("cssRadiusFor", () => {
  it("maps each CTA style to a CSS radius", () => {
    expect(cssRadiusFor("sharp")).toBe("0");
    expect(cssRadiusFor("pill")).toBe("9999px");
    expect(cssRadiusFor("soft")).toBe("6px");
    expect(cssRadiusFor("rounded")).toBe("8px");
  });
});

describe("findTemplate", () => {
  it("finds a template by id and returns undefined for unknown ids", () => {
    expect(findTemplate(DEFAULT_TEMPLATE_ID)?.name).toBe("Apex");
    expect(findTemplate("nope")).toBeUndefined();
    expect(LANDING_PAGE_TEMPLATES.length).toBeGreaterThan(0);
  });
});

describe("defaults", () => {
  it("seed a fresh project with empty business info and the apex brand", () => {
    expect(DEFAULT_BUSINESS_INFO.businessName).toBe("");
    expect(DEFAULT_BRAND_SETTINGS.ctaButtonStyle).toBe("rounded");
  });
});
