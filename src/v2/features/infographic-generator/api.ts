/**
 * @file Infographic Generator service: extracts key points from raw content via
 *   the `generate-infographic-content` edge function, then renders an image via
 *   `generate-infographic`, normalizing every failure to {@link ApiError}.
 * @layer feature:infographic-generator (api)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * The ONLY infographic-generator module that touches `@/shared/supabase`. Both
 * edge functions report EVERY failure (bad input 400, rate limit 429, provider
 * outage/timeout 5xx, content-policy decline) as a non-2xx status with a
 * `{ error }` (and, for declines, `{ contentPolicyViolation, policyExplanation }`)
 * JSON body. `@supabase/functions-js` collapses those into an error result with
 * `data: null` and the raw {@link Response} on `response`, so the human-readable
 * reason must be read from `response.json()` — otherwise the caller only sees the
 * library's generic "non-2xx status code" message.
 */
import { supabase } from "@/shared/supabase";
import { ApiError, toApiError } from "@/v2/api/errors";

/** Error code marking a content-policy decline (surfaced distinctly by the UI). */
export const CONTENT_POLICY_CODE = "content_policy_violation";

/** The AI-extracted, structured summary of the user's raw content. */
export interface ProcessedContent {
  /** Short headline for the infographic. */
  readonly headline: string;
  /** The kind of content (e.g. "How-to", "Stats"). */
  readonly contentType: string;
  /** The key points to render. */
  readonly points: readonly string[];
}

/** A complete brief for a single infographic generation request. */
export interface InfographicInput {
  /** Raw content to extract key points from (min 1 char, enforced by the form). */
  readonly content: string;
  /** Selected visual style id (one of the catalog styles). */
  readonly styleId: string;
  /** Selected output size id (one of {@link SIZE_PRESETS}). */
  readonly sizeId: string;
}

/** A generated infographic ready to preview and download. */
export interface InfographicResult {
  /** URL of the generated infographic image. */
  readonly imageUrl: string;
  /** The extracted content that drove this render. */
  readonly processedContent: ProcessedContent;
}

/** A brief for regenerating from already-extracted content. */
export interface RegenerateInput {
  /** The previously-extracted content to re-render. */
  readonly processedContent: ProcessedContent;
  /** Selected visual style id. */
  readonly styleId: string;
  /** Selected output size id. */
  readonly sizeId: string;
}

const EXTRACT_FUNCTION = "generate-infographic-content";
const GENERATE_FUNCTION = "generate-infographic";

/** Success body of the `generate-infographic-content` edge function. */
interface ExtractResponse {
  readonly headline?: string;
  readonly contentType?: string;
  readonly points?: readonly string[];
}

/** Success body of the `generate-infographic` edge function. */
interface GenerateResponse {
  readonly imageUrl?: string;
}

/** A raw invoke result narrowed to a type-safe shape. */
interface InvokeResult<T> {
  readonly data: T | null;
  readonly error: unknown;
  readonly response?: Response;
}

/** Pulls a non-empty string field out of a parsed JSON body, if any. */
function extractStringField(body: unknown, key: string): string | null {
  if (typeof body !== "object" || body === null || !(key in body)) {
    return null;
  }
  const value = (body as Record<string, unknown>)[key];
  return typeof value === "string" && value !== "" ? value : null;
}

/** True when a parsed body flags a content-policy violation. */
function isContentPolicyBody(body: unknown): boolean {
  return (
    typeof body === "object" &&
    body !== null &&
    "contentPolicyViolation" in body &&
    (body as { contentPolicyViolation: unknown }).contentPolicyViolation === true
  );
}

/**
 * Normalizes a failed edge invocation into an {@link ApiError}. Reads the raw
 * response body first (the only place the real message lives): a content-policy
 * decline becomes an {@link ApiError} tagged {@link CONTENT_POLICY_CODE}; a plain
 * `{ error }` reason keeps `code`; anything unreadable falls back to
 * {@link toApiError} (network errors have no response at all).
 */
async function toEdgeFunctionError(
  error: unknown,
  response: Response | undefined,
  code: string,
): Promise<ApiError> {
  if (response !== undefined) {
    try {
      const body: unknown = await response.json();
      if (isContentPolicyBody(body)) {
        const explanation =
          extractStringField(body, "policyExplanation") ??
          extractStringField(body, "error") ??
          "Content policy violation detected.";
        return new ApiError(explanation, CONTENT_POLICY_CODE);
      }
      const message = extractStringField(body, "error");
      if (message !== null) {
        return new ApiError(message, code);
      }
    } catch {
      // Body missing or not JSON — fall through to the generic normalization.
    }
  }
  return toApiError(error);
}

/**
 * Extracts structured content from `content` via the
 * `generate-infographic-content` edge function.
 * Throws {@link ApiError} on any failure (edge error, empty/missing result).
 */
export async function extractContent(content: string): Promise<ProcessedContent> {
  const { data, error, response } = (await supabase.functions.invoke<ExtractResponse>(
    EXTRACT_FUNCTION,
    { body: { content } },
  )) as InvokeResult<ExtractResponse>;

  if (error !== null) {
    throw await toEdgeFunctionError(error, response, "extract_content_error");
  }

  if (data === null || typeof data.headline !== "string" || data.headline === "") {
    throw new ApiError("Failed to extract content. Try again.", "empty_result");
  }

  return {
    headline: data.headline,
    contentType: typeof data.contentType === "string" ? data.contentType : "",
    points: Array.isArray(data.points) ? data.points : [],
  };
}

/**
 * Renders an infographic image for `processedContent` via the
 * `generate-infographic` edge function.
 * Throws {@link ApiError} on any failure (edge error, content policy, empty result).
 */
export async function renderInfographic(input: RegenerateInput): Promise<string> {
  const { data, error, response } = (await supabase.functions.invoke<GenerateResponse>(
    GENERATE_FUNCTION,
    {
      body: {
        processedContent: input.processedContent,
        styleId: input.styleId,
        sizeId: input.sizeId,
      },
    },
  )) as InvokeResult<GenerateResponse>;

  if (error !== null) {
    throw await toEdgeFunctionError(error, response, "generate_infographic_error");
  }

  const imageUrl = data?.imageUrl;
  if (data === null || typeof imageUrl !== "string" || imageUrl === "") {
    throw new ApiError("No infographic was returned. Try again.", "empty_result");
  }

  return imageUrl;
}

/**
 * Full generation flow: extract key points, then render the infographic.
 * Throws {@link ApiError} on any failure in either step.
 */
export async function generateInfographic(
  input: InfographicInput,
): Promise<InfographicResult> {
  const processedContent = await extractContent(input.content);
  const imageUrl = await renderInfographic({
    processedContent,
    styleId: input.styleId,
    sizeId: input.sizeId,
  });
  return { imageUrl, processedContent };
}
