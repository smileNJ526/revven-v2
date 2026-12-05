/**
 * @file Tests (web-scraper): the result panel's loading/empty/result/analysis states.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component test: mocks nothing; drives the DOM as a user would.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { ScrapeResult } from "@/v2/features/web-scraper/api";
import { ScraperResult } from "@/v2/features/web-scraper/ScraperResult";

const result: ScrapeResult = {
  markdown: "# Hello world",
  html: "<h1>Hello</h1>",
  metadata: {
    title: "Example Domain",
    description: "A page",
    sourceURL: "https://example.com",
    statusCode: 200,
    scrapedAt: "2026-01-01T00:00:00.000Z",
  },
  screenshot: null,
};

function renderResult(overrides: Partial<Parameters<typeof ScraperResult>[0]> = {}) {
  return render(
    <ScraperResult
      isPending={false}
      result={result}
      analysisEnabled={false}
      isAnalyzing={false}
      analysis={null}
      onAnalyze={vi.fn()}
      {...overrides}
    />,
  );
}

describe("ScraperResult", () => {
  it("shows the idle placeholder before any scrape", () => {
    renderResult({ result: null });
    expect(screen.getByText(/your scraped content will appear here/i)).toBeInTheDocument();
  });

  it("shows a loading state while scraping", () => {
    renderResult({ isPending: true, result: null });
    expect(screen.getByTestId("scraper-loading")).toBeInTheDocument();
  });

  it("renders the scraped title and markdown", () => {
    renderResult();
    expect(screen.getByText("Example Domain")).toBeInTheDocument();
    expect(screen.getByText(/hello world/i)).toBeInTheDocument();
  });

  it("switches to the details tab", async () => {
    renderResult();
    await userEvent.click(screen.getByRole("tab", { name: /details/i }));
    expect(screen.getByText("https://example.com")).toBeInTheDocument();
  });

  it("hides analysis controls when disabled", () => {
    renderResult({ analysisEnabled: false });
    expect(screen.queryByText(/ai analysis/i)).not.toBeInTheDocument();
  });

  it("calls onAnalyze with the typed instructions", async () => {
    const onAnalyze = vi.fn();
    renderResult({ analysisEnabled: true, onAnalyze });

    await userEvent.type(
      screen.getByLabelText(/analysis instructions/i),
      "Extract pricing",
    );
    await userEvent.click(screen.getByRole("button", { name: /analyze with ai/i }));

    expect(onAnalyze).toHaveBeenCalledWith("Extract pricing");
  });

  it("renders the analysis and switches the button to re-analyze", () => {
    renderResult({ analysisEnabled: true, analysis: { analysis: "The summary." } });
    expect(screen.getByText(/the summary/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /re-analyze/i })).toBeInTheDocument();
  });

  it("shows an analyzing label while an analysis is in flight", () => {
    renderResult({ analysisEnabled: true, isAnalyzing: true });
    expect(screen.getByRole("button", { name: /analyzing/i })).toBeDisabled();
  });
});
