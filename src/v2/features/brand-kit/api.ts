/**
 * @file Brand Kit service: generates a single brand asset via the `edit-image`
 *   edge function and normalizes every failure to {@link ApiError}.
 * @layer feature:brand-kit (api)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * The ONLY brand-kit module that touches `@/shared/supabase`. The edge function
 * reports failures with a non-2xx status and a JSON body: a plain `{ error }`
 * for tier/limit/provider failures, or `{ contentPolicyViolation: true,
 * policyExplanation }` when the model refuses the prompt. Both are surfaced as
 * {@link ApiError} — the content-policy case carries the {@link CONTENT_POLICY_CODE}
 * code so the page can open its explanatory dialog instead of a plain error.
 */
import { supabase } from "@/shared/supabase";
import { getFunctionAuthHeaders } from "@/shared/function-auth";
import { ApiError, toApiError } from "@/v2/api/errors";

/** Error code marking a content-policy refusal (drives the policy dialog). */
export const CONTENT_POLICY_CODE = "content_policy";

const EDIT_IMAGE_FUNCTION = "edit-image";

/** Everything the service needs to generate one asset. */
export interface GenerateAssetRequest {
  /** Source logo URL the edit is based on. */
  readonly logoUrl: string;
  /** Fully-built generation prompt (see {@link buildPrompt}). */
  readonly prompt: string;
  /** Target width in pixels. */
  readonly width: number;
  /** Target height in pixels. */
  readonly height: number;
}

/** Success body of the `edit-image` edge function (subset we consume). */
interface EditImageResponse {
  /** URL of the generated image. */
  readonly imageUrl?: string | null;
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
 * Returns the policy explanation when `body` is a content-policy refusal,
 * otherwise null. Falls back to the generic `error` message, then a default.
 */
function extractContentPolicyExplanation(body: unknown): string | null {
  if (
    typeof body !== "object" ||
    body === null ||
    (body as { contentPolicyViolation?: unknown }).contentPolicyViolation !== true
  ) {
    return null;
  }
  const record = body as { policyExplanation?: unknown; error?: unknown };
  if (typeof record.policyExplanation === "string" && record.policyExplanation !== "") {
    return record.policyExplanation;
  }
  if (typeof record.error === "string" && record.error !== "") {
    return record.error;
  }
  return "The AI model declined to generate this content.";
}

/**
 * Normalizes a failed `edit-image` invocation into an {@link ApiError}. The
 * function returns non-2xx statuses that `functions-js` surfaces with
 * `data: null`, an `error`, and the raw {@link Response} on `response`. The
 * human-readable reason lives in that response's JSON body, so we read it first:
 * a content-policy refusal becomes an ApiError with {@link CONTENT_POLICY_CODE},
 * any other `{ error }` becomes a readable message. Falls back to
 * {@link toApiError} for network errors (no response) or unreadable bodies.
 */
async function toEditImageError(
  error: unknown,
  response: Response | undefined,
): Promise<ApiError> {
  if (response !== undefined) {
    try {
      const body: unknown = await response.json();
      const explanation = extractContentPolicyExplanation(body);
      if (explanation !== null) {
        return new ApiError(explanation, CONTENT_POLICY_CODE);
      }
      const message = extractErrorMessage(body);
      if (message !== null) {
        return new ApiError(message, "edit_image_error");
      }
    } catch {
      // Body missing or not JSON — fall through to the generic normalization.
    }
  }
  return toApiError(error);
}

/**
 * Generates one brand asset from `request` by invoking the `edit-image` edge
 * function. Resolves to the generated image URL; throws {@link ApiError} on any
 * failure (tier gate, rate limit, provider outage, content-policy refusal, or an
 * empty response).
 */
export async function generateBrandAsset(request: GenerateAssetRequest): Promise<string> {
  // `@supabase/functions-js` types the failure branch's `error` as `any`, which
  // trips no-unsafe-assignment on destructure. Narrow the response to a clean
  // shape so downstream handling stays fully type-safe.
  const { data, error, response } = (await supabase.functions.invoke<EditImageResponse>(
    EDIT_IMAGE_FUNCTION,
    {
      body: {
        imageUrl: request.logoUrl,
        prompt: request.prompt,
        width: request.width,
        height: request.height,
      },
      headers: await getFunctionAuthHeaders(),
    },
  )) as { data: EditImageResponse | null; error: unknown; response?: Response };

  if (error !== null) {
    throw await toEditImageError(error, response);
  }
  if (data === null || typeof data.imageUrl !== "string" || data.imageUrl === "") {
    throw new ApiError("No image was returned. Please try again.", "empty_response");
  }
  return data.imageUrl;
}
