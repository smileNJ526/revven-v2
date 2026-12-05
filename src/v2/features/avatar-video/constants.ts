/**
 * @file Avatar Video static options for the settings controls.
 * @layer feature:avatar-video (data)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Pure, dependency-light option lists shared by the form and the service. The
 * values are the exact strings the `generate-avatar-video` edge function reads.
 */
import type { TalkingStyle } from "./api";

/** A selectable option with a submit value and a display label. */
export interface SelectOption {
  /** Value sent to the edge function. */
  readonly value: string;
  /** Human-readable label. */
  readonly label: string;
}

/** Talking-style options, in display order. */
export const TALKING_STYLES: readonly { value: TalkingStyle; label: string }[] = [
  { value: "stable", label: "Stable" },
  { value: "expressive", label: "Expressive" },
];

/** Output resolutions the edge function accepts, in display order. */
export const RESOLUTIONS: readonly SelectOption[] = [
  { value: "720p", label: "720p" },
  { value: "1080p", label: "1080p" },
];

/** Output aspect ratios the edge function accepts, in display order. */
export const ASPECT_RATIOS: readonly SelectOption[] = [
  { value: "16:9", label: "Landscape (16:9)" },
  { value: "9:16", label: "Portrait (9:16)" },
  { value: "1:1", label: "Square (1:1)" },
];

/** Default talking style (matches the edge function's fallback). */
export const DEFAULT_TALKING_STYLE: TalkingStyle = "stable";

/** Default resolution. */
export const DEFAULT_RESOLUTION = "720p";

/** Default aspect ratio. */
export const DEFAULT_ASPECT_RATIO = "16:9";
