/**
 * @file Web Scraper React Query bindings.
 * @layer feature:web-scraper (hooks)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Both scraping and analysis are mutations (user-triggered side effects), not
 * queries, so they are intentionally uncached — each run is a fresh request.
 * Keys stay under the shared ["v2", ...] namespace for devtools/inspection
 * parity with queries.
 */
import { useMutation, type UseMutationResult } from "@tanstack/react-query";
import {
  analyzeScrapedContent,
  scrapeWebpage,
  type AnalyzeInput,
  type AnalyzeResult,
  type ScrapeInput,
  type ScrapeResult,
} from "./api";

/** Namespaced React Query keys for the web-scraper feature. */
export const webScraperKeys = {
  /** Root key for every web-scraper entry. */
  root: ["v2", "webScraper"] as const,
  /** Mutation key for a scrape run. */
  scrape: ["v2", "webScraper", "scrape"] as const,
  /** Mutation key for an analyze run. */
  analyze: ["v2", "webScraper", "analyze"] as const,
};

/** Mutation that scrapes a webpage from a {@link ScrapeInput} brief. */
export function useScrapeWebpage(): UseMutationResult<ScrapeResult, Error, ScrapeInput> {
  return useMutation<ScrapeResult, Error, ScrapeInput>({
    mutationKey: webScraperKeys.scrape,
    mutationFn: scrapeWebpage,
  });
}

/** Mutation that analyzes scraped content from an {@link AnalyzeInput} brief. */
export function useAnalyzeScrapedContent(): UseMutationResult<AnalyzeResult, Error, AnalyzeInput> {
  return useMutation<AnalyzeResult, Error, AnalyzeInput>({
    mutationKey: webScraperKeys.analyze,
    mutationFn: analyzeScrapedContent,
  });
}
