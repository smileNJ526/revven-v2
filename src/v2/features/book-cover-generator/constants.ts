/**
 * @file Book Cover Generator static options: genre and cover-style choices.
 * @layer feature:book-cover-generator (data)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Pure, dependency-light constants shared by the form. Each genre/style value is
 * sent verbatim to the `generate-book-cover` edge function.
 */

/** A selectable dropdown option. */
export interface SelectOption {
  /** Value sent to the edge function. */
  readonly value: string;
  /** Display label. */
  readonly label: string;
}

/** Book genres offered in the form. */
export const GENRE_OPTIONS: readonly SelectOption[] = [
  { value: "Fiction", label: "Fiction" },
  { value: "Non-Fiction", label: "Non-Fiction" },
  { value: "Mystery", label: "Mystery" },
  { value: "Romance", label: "Romance" },
  { value: "Science Fiction", label: "Science Fiction" },
  { value: "Fantasy", label: "Fantasy" },
  { value: "Thriller", label: "Thriller" },
  { value: "Horror", label: "Horror" },
  { value: "Biography", label: "Biography" },
  { value: "Self-Help", label: "Self-Help" },
  { value: "Business", label: "Business" },
  { value: "Children's", label: "Children's" },
];

/** Cover art styles offered in the form. */
export const STYLE_OPTIONS: readonly SelectOption[] = [
  { value: "Modern and Professional", label: "Modern & Professional" },
  { value: "Classic and Elegant", label: "Classic & Elegant" },
  { value: "Bold and Dramatic", label: "Bold & Dramatic" },
  { value: "Minimalist", label: "Minimalist" },
  { value: "Artistic and Abstract", label: "Artistic & Abstract" },
  { value: "Photographic", label: "Photographic" },
  { value: "Illustrated", label: "Illustrated" },
  { value: "Vintage", label: "Vintage" },
];

/** Default genre selection so the dropdown never starts empty. */
export const DEFAULT_GENRE = "Fiction";
/** Default cover style selection so the dropdown never starts empty. */
export const DEFAULT_STYLE = "Modern and Professional";

/** Supported download encodings for the generated cover. */
export type DownloadFormat = "png" | "jpg";
