/**
 * @file Web Scraper static options + defaults.
 * @layer feature:web-scraper (data)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Pure, dependency-light constants shared by the form and the page. Values match
 * the v1 tool so edge-function payloads stay byte-for-byte compatible.
 */
import type { ScrapeFormat } from "./api";

/** A selectable output format for the scraper. */
export interface FormatOption {
  /** Value used to build the edge function's `formats` array. */
  readonly value: ScrapeFormat;
  /** Human-readable label for the format dropdown. */
  readonly label: string;
}

/** A selectable wait time before scraping. */
export interface WaitOption {
  /** Wait time in whole seconds. */
  readonly value: number;
  /** Human-readable label for the wait dropdown. */
  readonly label: string;
}

/** Default output format. */
export const DEFAULT_FORMAT: ScrapeFormat = "Markdown";

/** The output formats the edge function accepts, in display order. */
export const FORMAT_OPTIONS: readonly FormatOption[] = [
  { value: "Markdown", label: "Markdown" },
  { value: "HTML", label: "HTML" },
  { value: "Both", label: "Markdown + HTML" },
];

/** The wait times offered before scraping, in display order. */
export const WAIT_OPTIONS: readonly WaitOption[] = [
  { value: 0, label: "None (fastest)" },
  { value: 1, label: "1 second" },
  { value: 3, label: "3 seconds" },
  { value: 5, label: "5 seconds" },
];

/** Default analysis instructions offered for the AI analysis step. */
export const DEFAULT_ANALYSIS_INSTRUCTIONS =
  "Provide a comprehensive summary with key takeaways and actionable insights.";

/** Returns true when `url` is a well-formed http(s) URL. */
export function isValidHttpUrl(url: string): boolean {
  const trimmed = url.trim();
  return trimmed.startsWith("http://") || trimmed.startsWith("https://");
}
