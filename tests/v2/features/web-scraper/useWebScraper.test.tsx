/**
 * @file Tests (web-scraper): the scrape + analyze mutation hooks.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the service module ("@/v2/features/web-scraper/api").
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import { createTestQueryClient } from "@tests/v2/utils";
import type {
  AnalyzeInput,
  AnalyzeResult,
  ScrapeInput,
  ScrapeResult,
} from "@/v2/features/web-scraper/api";
import {
  useAnalyzeScrapedContent,
  useScrapeWebpage,
  webScraperKeys,
} from "@/v2/features/web-scraper/useWebScraper";

const mockScrape = vi.hoisted(() => vi.fn<(input: ScrapeInput) => Promise<ScrapeResult>>());
const mockAnalyze = vi.hoisted(() => vi.fn<(input: AnalyzeInput) => Promise<AnalyzeResult>>());

vi.mock("@/v2/features/web-scraper/api", () => ({
  scrapeWebpage: mockScrape,
  analyzeScrapedContent: mockAnalyze,
}));

const scrapeInput: ScrapeInput = {
  url: "https://example.com",
  format: "Markdown",
  mainContentOnly: true,
  includeScreenshots: false,
  textOnly: false,
  waitSeconds: 0,
};

const scrapeResult: ScrapeResult = {
  markdown: "# Hello",
  html: "",
  metadata: {
    title: "Example",
    description: "",
    sourceURL: "https://example.com",
    statusCode: 200,
    scrapedAt: "2026-01-01T00:00:00.000Z",
  },
  screenshot: null,
};

const analyzeInput: AnalyzeInput = {
  markdown: "# Hello",
  metadata: scrapeResult.metadata,
  instructions: "Summarize",
};

function createWrapper(queryClient: ReturnType<typeof createTestQueryClient>) {
  return function Wrapper({ children }: { children: ReactNode }): ReactElement {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

describe("useScrapeWebpage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("exposes stable namespaced mutation keys", () => {
    expect(webScraperKeys.scrape).toEqual(["v2", "webScraper", "scrape"]);
    expect(webScraperKeys.analyze).toEqual(["v2", "webScraper", "analyze"]);
  });

  it("returns the scraped result on success", async () => {
    mockScrape.mockResolvedValue(scrapeResult);
    const { result: hook } = renderHook(() => useScrapeWebpage(), {
      wrapper: createWrapper(createTestQueryClient()),
    });

    hook.current.mutate(scrapeInput);

    await waitFor(() => {
      expect(hook.current.isSuccess).toBe(true);
    });
    expect(hook.current.data).toEqual(scrapeResult);
    expect(mockScrape).toHaveBeenCalledWith(scrapeInput);
  });

  it("surfaces service failures as ApiError", async () => {
    mockScrape.mockRejectedValue(new ApiError("nope", "scrape_webpage_error"));
    const { result: hook } = renderHook(() => useScrapeWebpage(), {
      wrapper: createWrapper(createTestQueryClient()),
    });

    hook.current.mutate(scrapeInput);

    await waitFor(() => {
      expect(hook.current.isError).toBe(true);
    });
    expect(hook.current.error).toBeInstanceOf(ApiError);
  });
});

describe("useAnalyzeScrapedContent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns the analysis on success", async () => {
    mockAnalyze.mockResolvedValue({ analysis: "summary" });
    const { result: hook } = renderHook(() => useAnalyzeScrapedContent(), {
      wrapper: createWrapper(createTestQueryClient()),
    });

    hook.current.mutate(analyzeInput);

    await waitFor(() => {
      expect(hook.current.isSuccess).toBe(true);
    });
    expect(hook.current.data).toEqual({ analysis: "summary" });
    expect(mockAnalyze).toHaveBeenCalledWith(analyzeInput);
  });
});
