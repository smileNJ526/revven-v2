/**
 * @file Web Scraper tool page: scrape form + scraped result + AI analysis.
 * @layer pages
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Composition page: it owns the request lifecycle (scrape + analyze mutations),
 * renders the idle/loading/error/success states around the presentational form
 * and result, and performs analysis orchestration. Auth is enforced by the
 * route's RequireAuth wrapper.
 */
import { GlobeAltIcon } from "@heroicons/react/24/outline";
import { useState, type ReactElement } from "react";
import { ApiError } from "@/v2/api/errors";
import { ScraperForm } from "@/v2/features/web-scraper/ScraperForm";
import { ScraperResult } from "@/v2/features/web-scraper/ScraperResult";
import type { AnalyzeResult, ScrapeInput } from "@/v2/features/web-scraper/api";
import { DEFAULT_ANALYSIS_INSTRUCTIONS } from "@/v2/features/web-scraper/constants";
import {
  useAnalyzeScrapedContent,
  useScrapeWebpage,
} from "@/v2/features/web-scraper/useWebScraper";

/** Renders the Web Scraper (form + result + analysis states). */
export function WebScraperPage(): ReactElement {
  const scrape = useScrapeWebpage();
  const analyze = useAnalyzeScrapedContent();
  const [lastInput, setLastInput] = useState<ScrapeInput | null>(null);
  const [analysis, setAnalysis] = useState<AnalyzeResult | null>(null);

  function handleScrape(input: ScrapeInput): void {
    setLastInput(input);
    setAnalysis(null);
    scrape.mutate(input);
  }

  function handleRetry(): void {
    if (lastInput) {
      scrape.mutate(lastInput);
    }
  }

  function handleAnalyze(instructions: string): void {
    const result = scrape.data;
    if (!result) {
      return;
    }
    analyze.mutate(
      {
        markdown: result.markdown,
        metadata: result.metadata,
        instructions: instructions.trim() !== "" ? instructions : DEFAULT_ANALYSIS_INSTRUCTIONS,
      },
      {
        onSuccess: (data) => {
          setAnalysis(data);
        },
      },
    );
  }

  function renderResult(): ReactElement {
    if (scrape.isError) {
      const message =
        scrape.error instanceof ApiError ? scrape.error.message : "Something went wrong.";
      return (
        <div className="flex flex-col items-start gap-3 rounded-lg border bg-card p-6 text-card-foreground">
          <p className="text-sm font-medium text-destructive">{message}</p>
          <button
            type="button"
            onClick={handleRetry}
            className="rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Retry
          </button>
        </div>
      );
    }
    return (
      <ScraperResult
        isPending={scrape.isPending}
        result={scrape.data ?? null}
        analysisEnabled={scrape.data !== undefined}
        isAnalyzing={analyze.isPending}
        analysis={analysis}
        onAnalyze={handleAnalyze}
      />
    );
  }

  return (
    <section className="flex flex-col gap-6 py-8" aria-labelledby="ws-heading">
      <header className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <GlobeAltIcon className="h-6 w-6" />
        </span>
        <div>
          <h1 id="ws-heading" className="text-2xl font-semibold tracking-tight">
            Web Scraper
          </h1>
          <p className="text-muted-foreground">Extract clean content from any page.</p>
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <ScraperForm isPending={scrape.isPending} onScrape={handleScrape} />
        <div aria-live="polite">{renderResult()}</div>
      </div>
    </section>
  );
}
