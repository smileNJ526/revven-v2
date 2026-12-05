/**
 * @file VSL Generator static option sets + an empty-draft factory.
 * @layer feature:vsl-generator (data)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Pure, dependency-light constants shared by the form and the page (single
 * source of truth, easy to unit test).
 */
import type { VslProjectDraft } from "./api";

/** Target runtimes offered in the length dropdown. */
export const VSL_LENGTHS: readonly string[] = ["10-12 min", "12-15 min", "15-20 min"];

/** Copy tones offered in the tone dropdown. */
export const VSL_TONES: readonly string[] = [
  "Professional",
  "Casual",
  "Inspirational",
  "Educational",
  "Friendly",
];

/** Guarantee-length labels offered in the guarantee dropdown. */
export const VSL_GUARANTEES: readonly string[] = ["30 Days", "60 Days", "90 Days", "Custom"];

/** Builds a blank project draft with the same defaults the old form used. */
export function emptyDraft(): VslProjectDraft {
  return {
    projectName: "",
    mode: "simple",
    productName: "",
    whatItDoes: "",
    monthlyPrice: null,
    annualPrice: null,
    targetAudience: "",
    mainBenefit: "",
    uniqueMechanism: "",
    mainProblem: "",
    whatTheyTried: "",
    dreamOutcome: "",
    vslLength: "12-15 min",
    tone: "Professional",
    energyLevel: 7,
    guarantee: "30 Days",
  };
}
