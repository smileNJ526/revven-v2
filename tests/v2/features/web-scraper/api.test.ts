/**
 * @file Tests (web-scraper): the scrape + analyze services — edge invocation,
 *   result shaping, and non-2xx error surfacing.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the `@/shared/supabase` facade. The invoke mock
 * mirrors real `@supabase/functions-js` semantics: a non-2xx status yields
 * `data: null`, an `error`, and the raw body on `response.json()`.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import {
  analyzeScrapedContent,
  scrapeWebpage,
  type AnalyzeInput,
  type ScrapeInput,
} from "@/v2/features/web-scraper/api";

const db = vi.hoisted(() => ({
  invokeData: null as unknown,
  invokeError: null as unknown,
  invokeResponse: undefined as { json: () => Promise<unknown> } | undefined,
  invokeCalls: [] as { name: string; options: unknown }[],
}));

vi.mock("@/shared/supabase", () => ({
  supabase: {
    functions: {
      invoke: (name: string, options: unknown) => {
        db.invokeCalls.push({ name, options });
        return Promise.resolve({
          data: db.invokeData,
          error: db.invokeError,
          response: db.invokeResponse,
        });
      },
    },
  },
}));

const scrapeInput: ScrapeInput = {
  url: "  https://example.com  ",
  format: "Markdown",
  mainContentOnly: true,
  includeScreenshots: false,
  textOnly: false,
  waitSeconds: 3,
};

function scrapeSuccess(): unknown {
  return {
    data: {
      markdown: "# Hello ![x](y.png) world",
      html: "<h1>Hello</h1>",
      screenshot: "https://cdn/shot.png",
      metadata: {
        title: "Example Domain",
        description: "A page",
        sourceURL: "https://example.com/",
        statusCode: 200,
      },
    },
  };
}

describe("scrapeWebpage", () => {
  beforeEach(() => {
    db.invokeData = scrapeSuccess();
    db.invokeError = null;
    db.invokeResponse = undefined;
    db.invokeCalls = [];
  });

  it("returns the shaped result and calls scrape-webpage with a trimmed url", async () => {
    const result = await scrapeWebpage(scrapeInput);
    expect(result.metadata.title).toBe("Example Domain");
    expect(result.html).toBe("<h1>Hello</h1>");
    expect(result.screenshot).toBe("https://cdn/shot.png");
    expect(typeof result.metadata.scrapedAt).toBe("string");

    expect(db.invokeCalls).toHaveLength(1);
    const call = db.invokeCalls[0];
    expect(call?.name).toBe("scrape-webpage");
    const body = (
      call?.options as
        | {
            body?: {
              url?: string;
              formats?: string[];
              onlyMainContent?: boolean;
              waitFor?: number;
              includeScreenshots?: boolean;
            };
          }
        | undefined
    )?.body;
    expect(body?.url).toBe("https://example.com");
    expect(body?.formats).toEqual(["markdown"]);
    expect(body?.onlyMainContent).toBe(true);
    expect(body?.waitFor).toBe(3000);
    expect(body?.includeScreenshots).toBe(false);
  });

  it("builds both formats when requested", async () => {
    await scrapeWebpage({ ...scrapeInput, format: "Both" });
    const body = (db.invokeCalls[0]?.options as { body?: { formats?: string[] } } | undefined)?.body;
    expect(body?.formats).toEqual(["markdown", "html"]);
  });

  it("strips images from markdown when textOnly is set", async () => {
    const result = await scrapeWebpage({ ...scrapeInput, textOnly: true });
    expect(result.markdown).not.toContain("![x]");
    expect(result.markdown).toContain("Hello");
  });

  it("keeps images when textOnly is off", async () => {
    const result = await scrapeWebpage(scrapeInput);
    expect(result.markdown).toContain("![x](y.png)");
  });

  it("defaults metadata fields when the edge omits them", async () => {
    db.invokeData = { data: { markdown: "hi" } };
    const result = await scrapeWebpage(scrapeInput);
    expect(result.metadata.title).toBe("Untitled");
    expect(result.metadata.sourceURL).toBe("https://example.com");
    expect(result.metadata.statusCode).toBe(200);
    expect(result.html).toBe("");
    expect(result.screenshot).toBeNull();
  });

  it("surfaces the error message from a non-2xx response body", async () => {
    db.invokeData = null;
    db.invokeError = new Error("Edge Function returned a non-2xx status code");
    db.invokeResponse = {
      json: () => Promise.resolve({ error: "Firecrawl rate limit reached." }),
    };
    await expect(scrapeWebpage(scrapeInput)).rejects.toMatchObject({
      message: "Firecrawl rate limit reached.",
      code: "scrape_webpage_error",
    });
  });

  it("surfaces a { message } body when { error } is absent", async () => {
    db.invokeData = null;
    db.invokeError = new Error("generic");
    db.invokeResponse = { json: () => Promise.resolve({ message: "Scraping failed" }) };
    await expect(scrapeWebpage(scrapeInput)).rejects.toMatchObject({
      message: "Scraping failed",
    });
  });

  it("falls back to the library error when the body carries no error key", async () => {
    db.invokeData = null;
    db.invokeError = new Error("boom");
    db.invokeResponse = { json: () => Promise.resolve({}) };
    await expect(scrapeWebpage(scrapeInput)).rejects.toMatchObject({ message: "boom" });
  });

  it("falls back to the library error when the body is not JSON", async () => {
    db.invokeData = null;
    db.invokeError = new Error("kaboom");
    db.invokeResponse = { json: () => Promise.reject(new Error("not json")) };
    await expect(scrapeWebpage(scrapeInput)).rejects.toMatchObject({ message: "kaboom" });
  });

  it("normalizes a network error (no response) to ApiError", async () => {
    db.invokeData = null;
    db.invokeError = new Error("network down");
    db.invokeResponse = undefined;
    await expect(scrapeWebpage(scrapeInput)).rejects.toBeInstanceOf(ApiError);
    await expect(scrapeWebpage(scrapeInput)).rejects.toMatchObject({ message: "network down" });
  });

  it("throws ApiError when data is null with no error", async () => {
    db.invokeData = null;
    await expect(scrapeWebpage(scrapeInput)).rejects.toMatchObject({ code: "empty_result" });
  });

  it("throws ApiError when the payload has no data envelope", async () => {
    db.invokeData = {};
    await expect(scrapeWebpage(scrapeInput)).rejects.toMatchObject({ code: "empty_result" });
  });
});

const analyzeInput: AnalyzeInput = {
  markdown: "# Page",
  metadata: {
    title: "Example",
    description: "",
    sourceURL: "https://example.com",
    statusCode: 200,
    scrapedAt: "2026-01-01T00:00:00.000Z",
  },
  instructions: "Summarize this",
};

describe("analyzeScrapedContent", () => {
  beforeEach(() => {
    db.invokeData = { analysis: "This is the summary." };
    db.invokeError = null;
    db.invokeResponse = undefined;
    db.invokeCalls = [];
  });

  it("returns the analysis and calls analyze-scraped-content with the brief", async () => {
    const result = await analyzeScrapedContent(analyzeInput);
    expect(result).toEqual({ analysis: "This is the summary." });

    const call = db.invokeCalls[0];
    expect(call?.name).toBe("analyze-scraped-content");
    const body = (
      call?.options as
        | { body?: { markdown?: string; instructions?: string; metadata?: unknown } }
        | undefined
    )?.body;
    expect(body?.markdown).toBe("# Page");
    expect(body?.instructions).toBe("Summarize this");
    expect(body?.metadata).toEqual(analyzeInput.metadata);
  });

  it("surfaces the error message from a non-2xx response body", async () => {
    db.invokeData = null;
    db.invokeError = new Error("Edge Function returned a non-2xx status code");
    db.invokeResponse = { json: () => Promise.resolve({ error: "AI provider unavailable." }) };
    await expect(analyzeScrapedContent(analyzeInput)).rejects.toMatchObject({
      message: "AI provider unavailable.",
      code: "analyze_content_error",
    });
  });

  it("throws when a 200 body carries a soft error", async () => {
    db.invokeData = { error: "Prompt rejected" };
    await expect(analyzeScrapedContent(analyzeInput)).rejects.toMatchObject({
      message: "Prompt rejected",
      code: "analyze_content_error",
    });
  });

  it("normalizes a network error (no response) to ApiError", async () => {
    db.invokeData = null;
    db.invokeError = new Error("network down");
    db.invokeResponse = undefined;
    await expect(analyzeScrapedContent(analyzeInput)).rejects.toBeInstanceOf(ApiError);
  });

  it("throws ApiError when no analysis is returned", async () => {
    db.invokeData = { analysis: "" };
    await expect(analyzeScrapedContent(analyzeInput)).rejects.toMatchObject({
      code: "empty_result",
    });
  });

  it("throws ApiError when data is null with no error", async () => {
    db.invokeData = null;
    await expect(analyzeScrapedContent(analyzeInput)).rejects.toMatchObject({
      code: "empty_result",
    });
  });
});
