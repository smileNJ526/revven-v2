/**
 * @file Morph Me service: reads the active morph styles and transforms a selfie
 *   via the `morph-image` edge function (polling `check-image-status` when the
 *   provider runs the job asynchronously), normalizing failures to {@link ApiError}.
 * @layer feature:morph-me (api)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * The ONLY morph-me module that touches `@/shared/supabase`. The `morph-image`
 * edge function reports EVERY failure (bad input, content policy, provider
 * outage) as a non-2xx status with a `{ error }` JSON body. `@supabase/functions-js`
 * collapses those into an error result with `data: null` and the raw
 * {@link Response} on `response`, so the human-readable reason must be read from
 * `response.json()` — otherwise the caller only sees the library's generic
 * "non-2xx status code" message.
 */
import { supabase, type Tables } from "@/shared/supabase";
import { ApiError, toApiError } from "@/v2/api/errors";

/** A selectable artistic style, mapped from a `morph_styles` row. */
export interface MorphStyle {
  /** Stable style id (the `morph_styles.id`). */
  readonly id: string;
  /** Display name shown on the style card. */
  readonly name: string;
  /** Thumbnail image URL for the style card. */
  readonly thumbnail: string;
  /** Prompt sent to the model when this style is picked. */
  readonly prompt: string;
}

/** A complete brief for a single morph transformation. */
export interface MorphInput {
  /** The uploaded selfie as a data URL (base64) or hosted image URL. */
  readonly imageData: string;
  /** The chosen style's prompt (drives the transformation). */
  readonly prompt: string;
}

/** A transformed image ready to preview and download. */
export interface MorphResult {
  /** URL (or data URL) of the transformed image. */
  readonly url: string;
}

const MORPH_IMAGE_FUNCTION = "morph-image";
const CHECK_STATUS_FUNCTION = "check-image-status";
const MORPH_MODEL = "morphGptImage15";
const MORPH_STYLE_COLUMNS = "id, name, thumbnail_url, prompt";

/** Max poll attempts before giving up on an async transformation. */
const MAX_POLL_ATTEMPTS = 60;
/** Delay (ms) between the first few polls, then the steady-state delay. */
const FAST_POLL_MS = 1500;
const SLOW_POLL_MS = 2500;
const FAST_POLL_LIMIT = 3;

/** Success body of `morph-image`: either a finished image or a job to poll. */
interface MorphImageResponse {
  readonly image?: string;
  readonly status?: string;
  readonly requestId?: string;
}

/** Success body of `check-image-status` while polling an async job. */
interface CheckStatusResponse {
  readonly status?: string;
  readonly imageUrl?: string;
  readonly error?: string;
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
 * Normalizes a failed edge invocation into an {@link ApiError}. Reads the
 * `{ error }` reason out of the raw response body first (the only place the real
 * message lives), falling back to {@link toApiError} for network errors (no
 * response) or unreadable bodies.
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
        return new ApiError(message, "morph_image_error");
      }
    } catch {
      // Body missing or not JSON — fall through to the generic normalization.
    }
  }
  return toApiError(error);
}

/** Sleeps for `ms` milliseconds. */
function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Fetches the active morph styles in display order.
 * @throws {ApiError} On any PostgREST/network failure.
 */
export async function fetchMorphStyles(): Promise<MorphStyle[]> {
  const { data, error } = await supabase
    .from("morph_styles")
    .select(MORPH_STYLE_COLUMNS)
    .eq("is_active", true)
    .order("display_order", { ascending: true });

  if (error) {
    throw toApiError(error);
  }

  const rows = (data as
    | Pick<Tables<"morph_styles">, "id" | "name" | "thumbnail_url" | "prompt">[]
    | null) ?? [];
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    thumbnail: row.thumbnail_url,
    prompt: row.prompt,
  }));
}

/**
 * Polls `check-image-status` until the async morph job resolves.
 * @throws {ApiError} On edge failure, a failed job, or a timeout.
 */
async function pollMorphResult(requestId: string): Promise<string> {
  for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt++) {
    await delay(attempt < FAST_POLL_LIMIT ? FAST_POLL_MS : SLOW_POLL_MS);

    const { data, error, response } = (await supabase.functions.invoke<CheckStatusResponse>(
      CHECK_STATUS_FUNCTION,
      { body: { requestId, model: MORPH_MODEL } },
    )) as { data: CheckStatusResponse | null; error: unknown; response?: Response };

    if (error !== null) {
      throw await toEdgeFunctionError(error, response);
    }
    if (data?.status === "success" && typeof data.imageUrl === "string" && data.imageUrl !== "") {
      return data.imageUrl;
    }
    if (data?.status === "failed") {
      throw new ApiError(
        typeof data.error === "string" && data.error !== ""
          ? data.error
          : "Morph transformation failed",
        "morph_image_error",
      );
    }
  }

  throw new ApiError(
    "The transformation is taking longer than expected. Please try again in a moment.",
    "morph_timeout",
  );
}

/**
 * Transforms `input.imageData` into `input.prompt`'s style via the `morph-image`
 * edge function, polling for the result when the provider runs the job async.
 * Throws {@link ApiError} on any failure (edge error, failed/empty result).
 */
export async function morphImage(input: MorphInput): Promise<MorphResult> {
  const body: Record<string, unknown> = {
    imageData: input.imageData,
    prompt: input.prompt,
  };

  // `@supabase/functions-js` types the failure branch's `error` as `any`, which
  // trips no-unsafe-assignment on destructure. Narrow the response to a clean
  // shape so downstream handling stays fully type-safe.
  const { data, error, response } = (await supabase.functions.invoke<MorphImageResponse>(
    MORPH_IMAGE_FUNCTION,
    { body },
  )) as { data: MorphImageResponse | null; error: unknown; response?: Response };

  if (error !== null) {
    throw await toEdgeFunctionError(error, response);
  }

  if (data !== null && typeof data.image === "string" && data.image !== "") {
    return { url: data.image };
  }

  if (data?.status === "processing" && typeof data.requestId === "string" && data.requestId !== "") {
    const url = await pollMorphResult(data.requestId);
    return { url };
  }

  throw new ApiError("No image was returned. Try again.", "empty_result");
}
