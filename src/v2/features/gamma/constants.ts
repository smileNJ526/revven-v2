/**
 * @file Gamma static options + form limits (text mode, slide bounds, input cap).
 * @layer feature:gamma (data)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Pure, dependency-light constants shared by the form and the service. No enums
 * (erasableSyntaxOnly): the text mode is a union plus an `as const` option list.
 */

/** How the AI should treat the source text (matches the edge function's values). */
export type TextMode = "generate" | "condense" | "preserve";

/** A selectable text-processing mode for the deck. */
export interface TextModeOption {
  /** Value sent to the edge function. */
  readonly value: TextMode;
  /** Human-readable label for the dropdown. */
  readonly label: string;
}

/** The text modes the edge function accepts, in display order. */
export const TEXT_MODE_OPTIONS: readonly TextModeOption[] = [
  { value: "generate", label: "Generate - AI creates new content" },
  { value: "condense", label: "Condense - Summarize the content" },
  { value: "preserve", label: "Preserve - Keep original text" },
];

/** Maximum characters accepted in the content field. */
export const MAX_INPUT_CHARS = 750_000;
/** Minimum characters required before generation is allowed. */
export const MIN_INPUT_CHARS = 1;
/** Smallest number of slides that can be requested. */
export const MIN_SLIDES = 1;
/** Largest number of slides that can be requested. */
export const MAX_SLIDES = 30;
/** Default number of slides. */
export const DEFAULT_SLIDES = 10;
/** Above this slide count the UI warns about longer generation times. */
export const LARGE_DECK_THRESHOLD = 20;

/** Clamps `value` into the valid slide range, falling back to the default. */
export function clampSlides(value: number): number {
  if (!Number.isFinite(value)) {
    return DEFAULT_SLIDES;
  }
  return Math.min(MAX_SLIDES, Math.max(MIN_SLIDES, Math.trunc(value)));
}
