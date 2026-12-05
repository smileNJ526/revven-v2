/**
 * @file Tests (share): VSL script → labelled-section parsing.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import { describe, expect, it } from "vitest";
import { extractVslSections } from "@/v2/features/share/vslSections";

const FULL_SCRIPT = [
  "SECTION 1: HOOK",
  "",
  "Hook line.",
  "",
  "SECTION 2: PROBLEM",
  "",
  "Problem line.",
  "",
  "SECTION 3: STORY",
  "",
  "Story line.",
  "",
  "SECTION 4: MECHANISM",
  "",
  "Mechanism line.",
  "",
  "SECTION 5: PROOF",
  "",
  "Proof line.",
  "",
  "SECTION 6: OFFER",
  "",
  "Offer line.",
  "",
  "SECTION 7: URGENCY",
  "",
  "Urgency line.",
  "",
  "SECTION 8: CLOSE",
  "",
  "Close line.",
].join("\n");

describe("extractVslSections", () => {
  it("extracts all eight labelled sections with trimmed content", () => {
    const sections = extractVslSections(FULL_SCRIPT);
    expect(sections.map((section) => section.name)).toEqual([
      "Hook",
      "Problem Agitation",
      "Story / Discovery",
      "Mechanism / Solution",
      "Proof Stack",
      "Offer Reveal",
      "Urgency",
      "Close / CTA",
    ]);
    expect(sections[0]?.content).toBe("Hook line.");
    expect(sections[7]?.content).toBe("Close line.");
  });

  it("returns only the sections that are actually present", () => {
    const partial = ["SECTION 1: HOOK", "", "Only a hook."].join("\n");
    expect(extractVslSections(partial)).toEqual([{ name: "Hook", content: "Only a hook." }]);
  });

  it("skips a heading that has no body content", () => {
    const script = ["SECTION 1: HOOK", "", "SECTION 2: PROBLEM", "", "Problem body."].join("\n");
    expect(extractVslSections(script)).toEqual([
      { name: "Problem Agitation", content: "Problem body." },
    ]);
  });

  it("returns an empty array for an empty script", () => {
    expect(extractVslSections("")).toEqual([]);
  });
});
