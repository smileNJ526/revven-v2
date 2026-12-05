/**
 * @file Web Scraper service: calls the `scrape-webpage` and
 *   `analyze-scraped-content` edge functions and returns typed results,
 *   normalizing every failure to {@link ApiError}.
 * @layer feature:web-scraper (api)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * The ONLY web-scraper module that touches `@/shared/supabase`. Both edge
 * functions report EVERY failure (bad input 400, auth 401/403, rate limit 429,
 * not-found 404, provider outage/timeout 5xx) as a non-2xx status with a
 * `{ error }` (or `{ message }`) JSON body. `@supabase/functions-js` collapses
 * those into an error result with `data: null` and the raw {@link Response} on
 * `response`, so the human-readable reason must be read from `response.json()` —
 * otherwise the caller only sees the library's generic "non-2xx status code".
 */
import { supabase } from "@/shared/supabase";
import { ApiError, toApiError } from "@/v2/api/errors";

/** The output format(s) to request from the scraper. */
export type ScrapeFormat = "Markdown" | "HTML" | "Both";

/** A complete brief for a single scrape request. */
export interface ScrapeInput {
  /** The absolute URL to scrape (must start with http:// or https://). */
  readonly url: string;
  /** Which format(s) to extract. */
  readonly format: ScrapeFormat;
  /** Whether to extract only the main content of the page. */
  readonly mainContentOnly: boolean;
  /** Whether to capture a screenshot of the page. */
  readonly includeScreenshots: boolean;
  /** Whether to strip images from the returned markdown. */
  readonly textOnly: boolean;
  /** Seconds to wait before scraping (converted to ms for the edge function). */
  readonly waitSeconds: number;
}

/** Structured metadata about a scraped page. */
export interface ScrapeMetadata {
  /** Page title, or "Untitled" when the page omits one. */
  readonly title: string;
  /** Page description (may be empty). */
  readonly description: string;
  /** The resolved source URL of the scraped page. */
  readonly sourceURL: string;
  /** HTTP status code the scraper observed. */
  readonly statusCode: number;
  /** ISO timestamp of when the scrape completed. */
  readonly scrapedAt: string;
}

/** A scraped page ready to display. */
export interface ScrapeResult {
  /** Extracted markdown (images stripped when text-only was requested). */
  readonly markdown: string;
  /** Extracted HTML (empty when HTML was not requested). */
  readonly html: string;
  /** Structured page metadata. */
  readonly metadata: ScrapeMetadata;
  /** Data-URL or URL of the screenshot, or null when none was captured. */
  readonly screenshot: string | null;
}

/** A brief for an AI analysis request over already-scraped content. */
export interface AnalyzeInput {
  /** The scraped markdown to analyze. */
  readonly markdown: string;
  /** The scraped page metadata (passed through to the model). */
  readonly metadata: ScrapeMetadata;
  /** Free-form instructions guiding the analysis. */
  readonly instructions: string;
}

/** The AI analysis result. */
export interface AnalyzeResult {
  /** The generated analysis text (markdown). */
  readonly analysis: string;
}

const SCRAPE_WEBPAGE_FUNCTION = "scrape-webpage";
const ANALYZE_CONTENT_FUNCTION = "analyze-scraped-content";

/**
 * Success body of the `scrape-webpage` edge function. Failures are NOT returned
 * here — the function signals them with a non-2xx status and an error body.
 */
interface ScrapeWebpageResponse {
  readonly data?: {
    readonly markdown?: string;
    readonly html?: string;
    readonly screenshot?: string | null;
    readonly metadata?: {
      readonly title?: string;
      readonly description?: string;
      readonly sourceURL?: string;
      readonly statusCode?: number;
    };
  };
}

/** Success body of the `analyze-scraped-content` edge function. */
interface AnalyzeContentResponse {
  readonly analysis?: string;
  readonly error?: string;
}

/** Pulls a non-empty string `error`/`message` field out of a parsed body, if any. */
function extractErrorMessage(body: unknown): string | null {
  if (typeof body !== "object" || body === null) {
    return null;
  }
  const record = body as { error?: unknown; message?: unknown };
  if (typeof record.error === "string" && record.error !== "") {
    return record.error;
  }
  if (typeof record.message === "string" && record.message !== "") {
    return record.message;
  }
  return null;
}

/**
 * Normalizes a failed edge invocation into an {@link ApiError}. Reads the
 * `{ error }`/`{ message }` reason out of the raw response body first (the only
 * place the real message lives), falling back to {@link toApiError} for network
 * errors (no response) or unreadable bodies.
 */
async function toEdgeFunctionError(
  error: unknown,
  response: Response | undefined,
  code: string,
): Promise<ApiError> {
  if (response !== undefined) {
    try {
      const body: unknown = await response.json();
      const message = extractErrorMessage(body);
      if (message !== null) {
        return new ApiError(message, code);
      }
    } catch {
      // Body missing or not JSON — fall through to the generic normalization.
    }
  }
  return toApiError(error);
}

/** Converts a {@link ScrapeFormat} into the edge function's `formats` array. */
function toFormats(format: ScrapeFormat): string[] {
  const formats: string[] = [];
  if (format === "Markdown" || format === "Both") {
    formats.push("markdown");
  }
  if (format === "HTML" || format === "Both") {
    formats.push("html");
  }
  return formats;
}

/**
 * Scrapes a webpage for `input` via the `scrape-webpage` edge function.
 * Throws {@link ApiError} on any failure (edge error, empty/missing result).
 */
export async function scrapeWebpage(input: ScrapeInput): Promise<ScrapeResult> {
  const body: Record<string, unknown> = {
    url: input.url.trim(),
    formats: toFormats(input.format),
    onlyMainContent: input.mainContentOnly,
    waitFor: input.waitSeconds * 1000,
    includeScreenshots: input.includeScreenshots,
  };

  // `@supabase/functions-js` types the failure branch's `error` as `any`, which
  // trips no-unsafe-assignment on destructure. Narrow the response to a clean
  // shape so downstream handling stays fully type-safe.
  const { data, error, response } = (await supabase.functions.invoke<ScrapeWebpageResponse>(
    SCRAPE_WEBPAGE_FUNCTION,
    { body },
  )) as { data: ScrapeWebpageResponse | null; error: unknown; response?: Response };

  if (error !== null) {
    throw await toEdgeFunctionError(error, response, "scrape_webpage_error");
  }

  const page = data?.data;
  if (data === null || page === undefined) {
    throw new ApiError("No content was returned. Try again.", "empty_result");
  }

  let markdown = typeof page.markdown === "string" ? page.markdown : "";
  if (input.textOnly && markdown !== "") {
    markdown = markdown.replace(/!\[.*?\]\(.*?\)/g, "");
  }

  const meta = page.metadata;
  const title = typeof meta?.title === "string" && meta.title !== "" ? meta.title : "Untitled";
  const description = typeof meta?.description === "string" ? meta.description : "";
  const sourceURL =
    typeof meta?.sourceURL === "string" && meta.sourceURL !== "" ? meta.sourceURL : input.url.trim();
  const statusCode = typeof meta?.statusCode === "number" ? meta.statusCode : 200;

  return {
    markdown,
    html: typeof page.html === "string" ? page.html : "",
    metadata: {
      title,
      description,
      sourceURL,
      statusCode,
      scrapedAt: new Date().toISOString(),
    },
    screenshot: typeof page.screenshot === "string" && page.screenshot !== "" ? page.screenshot : null,
  };
}

/**
 * Analyzes already-scraped content via the `analyze-scraped-content` edge
 * function. Throws {@link ApiError} on any failure (edge error, empty result).
 */
export async function analyzeScrapedContent(input: AnalyzeInput): Promise<AnalyzeResult> {
  const body: Record<string, unknown> = {
    markdown: input.markdown,
    metadata: input.metadata,
    instructions: input.instructions,
  };

  const { data, error, response } = (await supabase.functions.invoke<AnalyzeContentResponse>(
    ANALYZE_CONTENT_FUNCTION,
    { body },
  )) as { data: AnalyzeContentResponse | null; error: unknown; response?: Response };

  if (error !== null) {
    throw await toEdgeFunctionError(error, response, "analyze_content_error");
  }

  // The edge function can return a 200 with an `{ error }` body on soft failures.
  if (data !== null && typeof data.error === "string" && data.error !== "") {
    throw new ApiError(data.error, "analyze_content_error");
  }

  const analysis = data?.analysis;
  if (data === null || typeof analysis !== "string" || analysis === "") {
    throw new ApiError("No analysis was returned. Try again.", "empty_result");
  }

  return { analysis };
}
