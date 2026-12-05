/**
 * @file Coloring Book Generator static options and tunables.
 * @layer feature:coloring-book-generator (data)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import type { BookSize, ColoringBookPhase, GenerationMode } from "./types";

/** A selectable option with a value and a display label. */
export interface Option<T extends string> {
  readonly value: T;
  readonly label: string;
}

/** Predefined coloring themes, in menu order (value must match the edge fn). */
export const THEME_OPTIONS: readonly Option<string>[] = [
  { value: "animals", label: "Animals" },
  { value: "nature", label: "Nature & Plants" },
  { value: "fantasy", label: "Fantasy & Magic" },
  { value: "ocean", label: "Ocean Life" },
  { value: "vehicles", label: "Vehicles & Transportation" },
  { value: "space", label: "Space & Planets" },
  { value: "mandalas", label: "Mandalas & Patterns" },
  { value: "dinosaurs", label: "Dinosaurs" },
  { value: "holidays", label: "Holidays & Celebrations" },
  { value: "fairytales", label: "Fairy Tales" },
];

/** Trim-size options. */
export const SIZE_OPTIONS: readonly Option<BookSize>[] = [
  { value: "8.5x11", label: '8.5" × 11" (US Letter)' },
  { value: "8x10", label: '8" × 10"' },
  { value: "6x9", label: '6" × 9"' },
  { value: "11x8.5", label: '11" × 8.5" (Landscape)' },
];

/** An interior-generation strategy plus a one-line explanation. */
export interface GenerationModeOption extends Option<GenerationMode> {
  readonly description: string;
}

/** The two ways to build the interior pages. */
export const GENERATION_MODE_OPTIONS: readonly GenerationModeOption[] = [
  {
    value: "automatic",
    label: "Automatic",
    description: "Generate every page in one go from your theme.",
  },
  {
    value: "page-by-page",
    label: "Page by page",
    description: "Craft each page individually with its own prompt or photo.",
  },
];

/** The wizard steps, in order, for the step indicator. */
export const PHASES: readonly { readonly id: ColoringBookPhase; readonly label: string }[] = [
  { id: "setup", label: "Setup" },
  { id: "cover", label: "Cover" },
  { id: "generate", label: "Generate" },
  { id: "preview", label: "Preview" },
  { id: "export", label: "Export" },
];

/** Default theme keyword. */
export const DEFAULT_THEME = "animals";
/** Default trim size. */
export const DEFAULT_SIZE: BookSize = "8.5x11";
/** Default interior-generation strategy. */
export const DEFAULT_GENERATION_MODE: GenerationMode = "automatic";
/** Minimum selectable page count. */
export const MIN_PAGES = 5;
/** Maximum selectable page count. */
export const MAX_PAGES = 15;
/** Default page count. */
export const DEFAULT_NUM_PAGES = 15;
/** Hard cap on pages included in a single exported PDF. */
export const MAX_EXPORT_PAGES = 30;

/** Fixed art-style direction sent to the cover generator. */
export const COVER_STYLE = "Vibrant and colorful, suitable for a coloring book cover";

/** Longest edge (px) the cover is downscaled to before export. */
export const COVER_MAX_DIMENSION = 1200;
/** Longest edge (px) each interior page is downscaled to before export. */
export const PAGE_MAX_DIMENSION = 1000;
/** JPEG quality used when compressing images for export. */
export const EXPORT_JPEG_QUALITY = 0.75;
