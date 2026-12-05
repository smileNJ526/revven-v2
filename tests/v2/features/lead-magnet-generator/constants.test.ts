/**
 * @file Tests: Lead Magnet Generator constants & pure helpers.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import { describe, expect, it } from "vitest";
import {
  DEFAULT_LANGUAGE,
  extractTitleFromRecommendation,
  fileBaseFromTitle,
  isRtl,
  languageByCode,
  languageName,
  LANGUAGE_OPTIONS,
  LEAD_MAGNET_STEPS,
  stepIndex,
} from "@/v2/features/lead-magnet-generator/constants";

describe("steps", () => {
  it("orders the tracked steps business → concept → title → content", () => {
    expect(LEAD_MAGNET_STEPS.map((step) => step.id)).toEqual([
      "business",
      "concept",
      "title",
      "content",
    ]);
  });

  it("maps each step to its index", () => {
    expect(stepIndex("business")).toBe(0);
    expect(stepIndex("content")).toBe(3);
  });
});

describe("language helpers", () => {
  it("defaults to English (US)", () => {
    expect(DEFAULT_LANGUAGE).toBe("en-US");
    expect(languageByCode("en-US").label).toContain("English");
  });

  it("falls back to English for an unknown code", () => {
    expect(languageByCode("zz-ZZ").value).toBe("en-US");
    expect(languageName("zz-ZZ")).toContain("English");
  });

  it("marks only right-to-left languages as RTL", () => {
    expect(isRtl("en-US")).toBe(false);
    const arabic = LANGUAGE_OPTIONS.find((option) => option.rtl);
    expect(arabic).toBeDefined();
    if (arabic !== undefined) {
      expect(isRtl(arabic.value)).toBe(true);
    }
  });
});

describe("extractTitleFromRecommendation", () => {
  it("returns a trimmed first line as the title", () => {
    const title = extractTitleFromRecommendation("The Ultimate SEO Checklist\nA detailed guide");
    expect(title.length).toBeGreaterThan(0);
    expect(title).not.toContain("\n");
  });

  it("handles an empty recommendation without throwing", () => {
    expect(() => extractTitleFromRecommendation("")).not.toThrow();
  });
});

describe("fileBaseFromTitle", () => {
  it("produces a filesystem-safe base name", () => {
    const base = fileBaseFromTitle("My Lead Magnet: 2026!", DEFAULT_LANGUAGE);
    expect(base).not.toMatch(/[/\\:*?"<>|]/);
    expect(base.length).toBeGreaterThan(0);
  });
});
