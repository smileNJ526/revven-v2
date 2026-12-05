/**
 * @file Shared Tailwind token class strings for the coloring-book slice.
 * @layer feature:coloring-book-generator (data)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Centralized so every step of the wizard shares one look; all classes use theme
 * tokens (no hard-coded colors) so light/dark mode work automatically.
 */

/** Field label. */
export const LABEL_CLASS = "block text-sm font-medium text-foreground";

/** Text input / select / textarea. */
export const FIELD_CLASS =
  "mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Surface card. */
export const CARD_CLASS = "rounded-lg border bg-card p-6 text-card-foreground";

/** Primary call-to-action button. */
export const PRIMARY_BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

/** Secondary / neutral button. */
export const SECONDARY_BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-md border border-input bg-background px-4 py-2.5 text-sm font-semibold text-foreground shadow-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

/** Small icon button overlaid on imagery. */
export const ICON_BUTTON =
  "inline-flex items-center justify-center rounded-md border border-input bg-background/80 p-2 text-foreground shadow-sm backdrop-blur transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";
