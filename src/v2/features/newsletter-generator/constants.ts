/**
 * @file Newsletter Generator static options + query-building helpers.
 * @layer feature:newsletter-generator (data)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Pure, dependency-light constants and helpers shared by the form and the page:
 * the tone/date-range option lists (single source of truth for the selects) and
 * the keyword-query builder used before calling the fetch-news service.
 */
import type { NewsletterDateRange, NewsletterTone } from "./api";

/** The editorial tones offered in the project form, in display order. */
export const TONE_OPTIONS: readonly NewsletterTone[] = [
  "Professional",
  "Casual",
  "Witty",
  "Educational",
  "Inspirational",
];

/** The news date ranges offered, in display order. */
export const DATE_RANGE_OPTIONS: readonly NewsletterDateRange[] = [
  "Today",
  "Last 3 Days",
  "Last Week",
  "Last Month",
];

/** Default tone for a new project. */
export const DEFAULT_TONE: NewsletterTone = "Professional";

/** Default date range for a new project. */
export const DEFAULT_DATE_RANGE: NewsletterDateRange = "Last Week";

/** Default number of articles to pre-select. */
export const DEFAULT_ARTICLE_COUNT = 5;

/**
 * Builds the news search query from raw keywords, falling back to the project
 * industry. Comma-separated terms become an `OR` query (multi-word terms are
 * quoted), mirroring the v1 tool's behavior exactly.
 */
export function buildQuery(customKeywords: string, industry: string): string {
  const raw = customKeywords.trim() !== "" ? customKeywords : industry;
  const terms = raw
    .split(",")
    .map((term) => term.trim())
    .filter((term) => term !== "");
  if (terms.length > 1) {
    return terms.map((term) => (term.includes(" ") ? `"${term}"` : term)).join(" OR ");
  }
  return raw;
}
