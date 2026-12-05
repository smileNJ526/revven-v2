/**
 * @file News-Jacking YouTube static options + labels.
 * @layer feature:news-jacking-youtube (data)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Pure, dependency-light constants shared by the form, result, and page. The
 * script-type union and its labels match the edge function's expected values;
 * duration options mirror the long-form dropdown of the old tool.
 */
import type { ScriptType } from "./api";

/** A selectable YouTube script format for the generator. */
export interface ScriptTypeOption {
  /** Value sent to the edge function (must match its accepted set). */
  readonly value: ScriptType;
  /** Human-readable label for the option. */
  readonly label: string;
  /** Short description shown under the label. */
  readonly description: string;
}

/** Default script format (matches the old tool's initial state). */
export const DEFAULT_SCRIPT_TYPE: ScriptType = "shorts";

/** The script formats the generator supports, in display order. */
export const SCRIPT_TYPES: readonly ScriptTypeOption[] = [
  { value: "shorts", label: "Shorts", description: "30-60 second vertical video" },
  { value: "long_form", label: "Long-form", description: "10-20 minute deep dive" },
  { value: "live", label: "Live stream", description: "Talking points and engagement" },
];

/** Short display labels for a {@link ScriptType}. */
export const SCRIPT_TYPE_LABELS: Record<ScriptType, string> = {
  shorts: "Shorts",
  long_form: "Long-form",
  live: "Live stream",
};

/** Default target duration for long-form scripts. */
export const DEFAULT_TARGET_DURATION = "10-15 minutes";

/** Target-duration options for long-form scripts, in display order. */
export const TARGET_DURATIONS: readonly string[] = [
  "8-10 minutes",
  "10-15 minutes",
  "15-20 minutes",
  "20-30 minutes",
];
