/**
 * @file Tests (ebook-generator): pure constant helpers.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import { describe, expect, it } from "vitest";
import {
  EBOOK_STEPS,
  fileBaseFromTitle,
  normalizeSlug,
  shareUrlFor,
  stepIndex,
} from "@/v2/features/ebook-generator/constants";

describe("ebook-generator constants", () => {
  describe("normalizeSlug", () => {
    it("lowercases, collapses non-alphanumerics, and trims dashes", () => {
      expect(normalizeSlug("  My Great Book!! ")).toBe("my-great-book");
    });

    it("caps the length at 80 characters", () => {
      expect(normalizeSlug("a".repeat(200))).toHaveLength(80);
    });

    it("returns an empty string for punctuation-only input", () => {
      expect(normalizeSlug("!!!")).toBe("");
    });
  });

  describe("shareUrlFor", () => {
    it("builds the public shared-book URL", () => {
      expect(shareUrlFor("https://app.test", "my-book")).toBe(
        "https://app.test/shared-book/my-book",
      );
    });
  });

  describe("fileBaseFromTitle", () => {
    it("sanitizes to a safe filename base", () => {
      expect(fileBaseFromTitle("My Book: Vol. 1")).toBe("my_book__vol__1");
    });

    it("falls back to 'ebook' when nothing usable remains", () => {
      expect(fileBaseFromTitle("!!!")).toBe("ebook");
    });
  });

  describe("stepIndex", () => {
    it("returns the ordered index of a step", () => {
      expect(stepIndex("brief")).toBe(0);
      expect(stepIndex("export")).toBe(EBOOK_STEPS.length - 1);
    });
  });
});
