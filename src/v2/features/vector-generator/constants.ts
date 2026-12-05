/**
 * @file Vector Generator static options + hex/RGB color helpers.
 * @layer feature:vector-generator (data)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Pure, dependency-light constants and converters shared by the form and the
 * service. The FAL model expects RGB objects, while the color pickers speak hex,
 * so both conversions live here (single source of truth, easy to unit test).
 */
import type { RGB } from "./api";

/** A selectable output aspect ratio for the FAL text-to-vector model. */
export interface ImageSizeOption {
  /** Value sent to the edge function (must match its VALID_SIZES set). */
  readonly value: string;
  /** Human-readable label for the size dropdown. */
  readonly label: string;
}

/** Default output size (matches the edge function's fallback). */
export const DEFAULT_IMAGE_SIZE = "square_hd";

/** The output sizes the edge function accepts, in display order. */
export const IMAGE_SIZES: readonly ImageSizeOption[] = [
  { value: "square_hd", label: "Square HD (1:1)" },
  { value: "square", label: "Square" },
  { value: "landscape_16_9", label: "Landscape (16:9)" },
  { value: "landscape_4_3", label: "Landscape (4:3)" },
  { value: "portrait_16_9", label: "Portrait (9:16)" },
  { value: "portrait_4_3", label: "Portrait (3:4)" },
];

/** Maximum number of preferred palette colors the model accepts. */
export const MAX_COLORS = 8;

/** Parses a `#rrggbb` (or `rrggbb`) hex string into {@link RGB}, or null if invalid. */
export function hexToRgb(hex: string): RGB | null {
  const match = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex.trim());
  if (match === null) {
    return null;
  }
  const [, r, g, b] = match;
  if (r === undefined || g === undefined || b === undefined) {
    return null;
  }
  return {
    r: parseInt(r, 16),
    g: parseInt(g, 16),
    b: parseInt(b, 16),
  };
}

/** Formats an {@link RGB} triple as a lowercase `#rrggbb` hex string. */
export function rgbToHex({ r, g, b }: RGB): string {
  return "#" + [r, g, b].map((value) => value.toString(16).padStart(2, "0")).join("");
}
