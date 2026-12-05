/**
 * @file Tests: Web Scraper page — idle/loading/success/error orchestration plus
 *   the AI analysis flow.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks one layer down: the SERVICE (scrapeWebpage/analyzeScrapedContent). The
 * hooks, React Query, and the presentational form/result all run for real.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import type {
  AnalyzeInput,
  AnalyzeResult,
  ScrapeInput,
  ScrapeResult,
} from "@/v2/features/web-scraper/api";
import { renderWithProviders } from "@tests/v2/utils";
import { WebScraperPage } from "@/v2/pages/WebScraperPage";

const mockScrape = vi.hoisted(() => vi.fn<(input: ScrapeInput) => Promise<ScrapeResult>>());
const mockAnalyze = vi.hoisted(() => vi.fn<(input: AnalyzeInput) => Promise<AnalyzeResult>>());

vi.mock("@/v2/features/web-scraper/api", () => ({
  scrapeWebpage: mockScrape,
  analyzeScrapedContent: mockAnalyze,
}));

const result: ScrapeResult = {
  markdown: "# Hello world",
  html: "",
  metadata: {
    title: "Example Domain",
    description: "",
    sourceURL: "https://example.com",
    statusCode: 200,
    scrapedAt: "2026-01-01T00:00:00.000Z",
  },
  screenshot: null,
};

async function fillAndScrape(): Promise<void> {
  await userEvent.type(screen.getByLabelText(/website url/i), "https://example.com");
  await userEvent.click(screen.getByRole("button", { name: /scrape page/i }));
}

describe("WebScraperPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows the idle placeholder before any scrape", () => {
    renderWithProviders(<WebScraperPage />);
    expect(screen.getByText(/your scraped content will appear here/i)).toBeInTheDocument();
  });

  it("renders the scraped content after a successful run", async () => {
    mockScrape.mockResolvedValue(result);
    renderWithProviders(<WebScraperPage />);

    await fillAndScrape();

    expect(await screen.findByText("Example Domain")).toBeInTheDocument();
    expect(mockScrape).toHaveBeenCalledWith(
      expect.objectContaining({ url: "https://example.com" }),
    );
  });

  it("surfaces a clear error message and retries on demand", async () => {
    mockScrape.mockRejectedValue(new ApiError("Firecrawl rate limit reached.", "scrape_webpage_error"));
    renderWithProviders(<WebScraperPage />);

    await fillAndScrape();

    expect(await screen.findByText(/rate limit reached/i)).toBeInTheDocument();
    expect(mockScrape).toHaveBeenCalledTimes(1);

    mockScrape.mockResolvedValue(result);
    await userEvent.click(screen.getByRole("button", { name: /retry/i }));

    await waitFor(() => {
      expect(mockScrape).toHaveBeenCalledTimes(2);
    });
    expect(await screen.findByText("Example Domain")).toBeInTheDocument();
  });

  it("shows a loading state while scraping", async () => {
    let resolve: (value: ScrapeResult) => void = () => undefined;
    mockScrape.mockReturnValue(
      new Promise<ScrapeResult>((res) => {
        resolve = res;
      }),
    );
    renderWithProviders(<WebScraperPage />);

    await fillAndScrape();

    expect(await screen.findByTestId("scraper-loading")).toBeInTheDocument();

    resolve(result);
    expect(await screen.findByText("Example Domain")).toBeInTheDocument();
  });

  it("runs an AI analysis over the scraped content", async () => {
    mockScrape.mockResolvedValue(result);
    mockAnalyze.mockResolvedValue({ analysis: "The generated summary." });
    renderWithProviders(<WebScraperPage />);

    await fillAndScrape();
    await screen.findByText("Example Domain");

    await userEvent.click(screen.getByRole("button", { name: /analyze with ai/i }));

    expect(await screen.findByText(/the generated summary/i)).toBeInTheDocument();
    expect(mockAnalyze).toHaveBeenCalledWith(
      expect.objectContaining({ markdown: "# Hello world" }),
    );
  });
});
