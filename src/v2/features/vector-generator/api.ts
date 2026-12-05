/**
 * @file Vector Generator service: calls the `generate-vector` edge function and
 *   returns a typed result, normalizing every failure to {@link ApiError}.
 * @layer feature:vector-generator (api)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * The ONLY vector-generator module that touches `@/shared/supabase`. The
 * `generate-vector` edge function reports EVERY failure (bad input 400, rate
 * limit 429, payment 402, provider outage/timeout 5xx) as a non-2xx status with
 * a `{ error }` JSON body. `@supabase/functions-js` collapses those into an
 * error result with `data: null` and the raw {@link Response} on `response`, so
 * the human-readable reason must be read from `response.json()` — otherwise the
 * caller only sees the library's generic "non-2xx status code" message.
 */
import { supabase } from "@/shared/supabase";
import { ApiError, toApiError } from "@/v2/api/errors";

/** An 8-bit RGB color triple (the shape the FAL model expects). */
export type RGB = { readonly r: number; readonly g: number; readonly b: number };

/** A complete brief for a single vector generation request. */
export interface VectorInput {
  /** The text prompt describing the vector (min 3 chars, enforced by the form). */
  readonly prompt: string;
  /** Output aspect ratio (one of {@link IMAGE_SIZES}). */
  readonly imageSize: string;
  /** Preferred palette colors to guide the model (may be empty). */
  readonly colors: readonly RGB[];
  /** Background color, or null to let the model decide. */
  readonly backgroundColor: RGB | null;
  /** Whether to run the provider's safety checker. */
  readonly safety: boolean;
}

/** A generated vector ready to preview and download. */
export interface VectorResult {
  /** URL of the generated SVG asset. */
  readonly url: string;
  /** Suggested download file name. */
  readonly fileName: string;
}

const GENERATE_VECTOR_FUNCTION = "generate-vector";

/**
 * Success body of the `generate-vector` edge function. Failures are NOT returned
 * here — the function signals them with a non-2xx status and a `{ error }` body.
 */
interface GenerateVectorResponse {
  readonly success?: boolean;
  readonly image?: { readonly url?: string; readonly file_name?: string };
}

/** Pulls a non-empty string `error` field out of a parsed JSON body, if any. */
function extractErrorMessage(body: unknown): string | null {
  if (typeof body !== "object" || body === null || !("error" in body)) {
    return null;
  }
  const value = (body as { error: unknown }).error;
  return typeof value === "string" && value !== "" ? value : null;
}

/**
 * Normalizes a failed `generate-vector` invocation into an {@link ApiError}.
 * Reads the `{ error }` reason out of the raw response body first (the only
 * place the real message lives), falling back to {@link toApiError} for network
 * errors (no response) or unreadable bodies.
 */
async function toEdgeFunctionError(
  error: unknown,
  response: Response | undefined,
): Promise<ApiError> {
  if (response !== undefined) {
    try {
      const body: unknown = await response.json();
      const message = extractErrorMessage(body);
      if (message !== null) {
        return new ApiError(message, "generate_vector_error");
      }
    } catch {
      // Body missing or not JSON — fall through to the generic normalization.
    }
  }
  return toApiError(error);
}

/**
 * Generates a vector for `input` via the `generate-vector` edge function.
 * Throws {@link ApiError} on any failure (edge error, empty/missing result).
 */
export async function generateVector(input: VectorInput): Promise<VectorResult> {
  const body: Record<string, unknown> = {
    prompt: input.prompt.trim(),
    image_size: input.imageSize,
    colors: input.colors,
    enable_safety_checker: input.safety,
  };
  if (input.backgroundColor !== null) {
    body.background_color = input.backgroundColor;
  }

  // `@supabase/functions-js` types the failure branch's `error` as `any`, which
  // trips no-unsafe-assignment on destructure. Narrow the response to a clean
  // shape so downstream handling stays fully type-safe.
  const { data, error, response } = (await supabase.functions.invoke<GenerateVectorResponse>(
    GENERATE_VECTOR_FUNCTION,
    { body },
  )) as { data: GenerateVectorResponse | null; error: unknown; response?: Response };

  if (error !== null) {
    throw await toEdgeFunctionError(error, response);
  }

  const url = data?.image?.url;
  if (data === null || typeof url !== "string" || url === "") {
    throw new ApiError("No vector was returned. Try again.", "empty_result");
  }

  const fileName = data.image?.file_name;
  return {
    url,
    fileName: typeof fileName === "string" && fileName !== "" ? fileName : "vector.svg",
  };
}
