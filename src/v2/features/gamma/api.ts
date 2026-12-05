/**
 * @file Gamma service: starts a presentation generation via the `gamma-generate`
 *   edge function, polls `gamma-status` until it finishes, and reads the current
 *   quota via the `check_gamma_quota` RPC — normalizing failures to {@link ApiError}.
 * @layer feature:gamma (api)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * The ONLY gamma module that touches `@/shared/supabase`. The `gamma-generate`
 * and `gamma-status` edge functions report failures as non-2xx statuses with a
 * `{ error }` JSON body. `@supabase/functions-js` collapses those into an error
 * result with `data: null` and the raw {@link Response} on `response`, so the
 * human-readable reason must be read from `response.json()` — otherwise the
 * caller only sees the library's generic "non-2xx status code" message.
 *
 * Generation is asynchronous on the provider side: `gamma-generate` returns a
 * `generationId`, then `gamma-status` is polled until it reports `completed`
 * (yielding the export URL) or `failed`. Polling delays are injectable so the
 * poll loop is deterministic under test.
 */
import { supabase } from "@/shared/supabase";
import { ApiError, toApiError } from "@/v2/api/errors";
import type { TextMode } from "./constants";

const GAMMA_GENERATE_FUNCTION = "gamma-generate";
const GAMMA_STATUS_FUNCTION = "gamma-status";
const CHECK_GAMMA_QUOTA_RPC = "check_gamma_quota";

/** A complete brief for a single presentation generation request. */
export interface GammaInput {
  /** The source content to turn into slides (trimmed by the form). */
  readonly inputText: string;
  /** How the AI should treat the source text. */
  readonly textMode: TextMode;
  /** Requested number of slides. */
  readonly numCards: number;
}

/** A generated presentation ready to download. */
export interface GammaResult {
  /** URL of the exported PowerPoint (.pptx) file. */
  readonly pptxUrl: string;
}

/** The caller's current monthly generation quota. */
export interface GammaQuota {
  readonly used: number;
  readonly limit: number;
  readonly remaining: number;
  readonly exceeded: boolean;
  readonly planType: string;
}

/** Tunable timings for the status poll loop (injected in tests for determinism). */
export interface GammaPollOptions {
  /** Delay before the first status check, in ms. */
  readonly initialDelayMs?: number;
  /** Delay between subsequent status checks, in ms. */
  readonly intervalMs?: number;
  /** Maximum number of status checks before giving up. */
  readonly maxAttempts?: number;
  /** Sleep implementation (swappable in tests). */
  readonly sleep?: (ms: number) => Promise<void>;
}

const DEFAULT_INITIAL_DELAY_MS = 15_000;
const DEFAULT_INTERVAL_MS = 10_000;
const DEFAULT_MAX_ATTEMPTS = 40;
/** Above this slide count the provider needs longer, so more attempts are allowed. */
const LARGE_DECK_THRESHOLD = 20;
const LARGE_DECK_MAX_ATTEMPTS = 60;

/** Success body of `gamma-generate`. Failures are signalled by a non-2xx status. */
interface GammaGenerateResponse {
  readonly error?: string;
  readonly data?: { readonly generationId?: string };
  readonly quota?: GammaQuotaResponse;
}

/** Success body of `gamma-status`. */
interface GammaStatusResponse {
  readonly data?: {
    readonly status?: string;
    readonly exportUrl?: string;
    readonly pptxUrl?: string;
    readonly error?: string;
  };
}

/** Raw shape returned by the `check_gamma_quota` RPC. */
interface GammaQuotaResponse {
  readonly used?: number;
  readonly limit?: number;
  readonly remaining?: number;
  readonly exceeded?: boolean;
  readonly plan_type?: string;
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

/** Default sleep used when the caller does not inject one. */
function realSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Starts a presentation generation and returns its provider generation id.
 * Throws {@link ApiError} on any failure (edge error, quota exceeded, missing id).
 */
async function startGeneration(input: GammaInput): Promise<string> {
  const body = {
    inputText: input.inputText.trim(),
    format: "presentation",
    textMode: input.textMode,
    numCards: input.numCards,
    exportAs: "pptx",
  };

  // `@supabase/functions-js` types the failure branch's `error` as `any`, which
  // trips no-unsafe-assignment on destructure. Narrow the response to a clean
  // shape so downstream handling stays fully type-safe.
  const { data, error, response } = (await supabase.functions.invoke<GammaGenerateResponse>(
    GAMMA_GENERATE_FUNCTION,
    { body },
  )) as { data: GammaGenerateResponse | null; error: unknown; response?: Response };

  if (error !== null) {
    throw await toEdgeFunctionError(error, response, "gamma_generate_error");
  }

  if (data !== null && typeof data.error === "string" && data.error !== "") {
    throw new ApiError(data.error, "gamma_generate_error");
  }

  const generationId = data?.data?.generationId;
  if (typeof generationId !== "string" || generationId === "") {
    throw new ApiError("Failed to start generation. Please try again.", "empty_result");
  }
  return generationId;
}

/**
 * Polls `gamma-status` for `generationId` until it reports completion or failure.
 * Throws {@link ApiError} if generation fails or does not finish in time.
 */
async function pollForCompletion(
  generationId: string,
  numCards: number,
  options: GammaPollOptions,
): Promise<GammaResult> {
  const initialDelayMs = options.initialDelayMs ?? DEFAULT_INITIAL_DELAY_MS;
  const intervalMs = options.intervalMs ?? DEFAULT_INTERVAL_MS;
  const maxAttempts =
    options.maxAttempts ??
    (numCards > LARGE_DECK_THRESHOLD ? LARGE_DECK_MAX_ATTEMPTS : DEFAULT_MAX_ATTEMPTS);
  const sleep = options.sleep ?? realSleep;

  await sleep(initialDelayMs);

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const { data, error } = (await supabase.functions.invoke<GammaStatusResponse>(
      GAMMA_STATUS_FUNCTION,
      { body: { generationId } },
    )) as { data: GammaStatusResponse | null; error: unknown };

    if (error === null && data !== null) {
      const status = data.data?.status;
      if (status === "completed") {
        const pptxUrl = data.data?.exportUrl ?? data.data?.pptxUrl;
        if (typeof pptxUrl === "string" && pptxUrl !== "") {
          return { pptxUrl };
        }
        throw new ApiError("No presentation was returned. Please try again.", "empty_result");
      }
      if (status === "failed") {
        const message = data.data?.error;
        throw new ApiError(
          typeof message === "string" && message !== ""
            ? message
            : "Generation failed. Please try again.",
          "gamma_status_failed",
        );
      }
    }
    // Transient status error or still processing: wait and retry.
    await sleep(intervalMs);
  }

  throw new ApiError(
    "Generation is taking longer than expected. Please check your recent presentations.",
    "gamma_status_timeout",
  );
}

/**
 * Generates a presentation for `input`: starts the job then polls until the
 * PowerPoint is ready. Throws {@link ApiError} on any failure.
 */
export async function generateGamma(
  input: GammaInput,
  options: GammaPollOptions = {},
): Promise<GammaResult> {
  const generationId = await startGeneration(input);
  return pollForCompletion(generationId, input.numCards, options);
}

/** Reads the caller's current Gamma quota via the `check_gamma_quota` RPC. */
export async function fetchGammaQuota(userId: string): Promise<GammaQuota> {
  const { data, error } = await supabase.rpc(CHECK_GAMMA_QUOTA_RPC, { p_user_id: userId });

  if (error !== null) {
    throw toApiError(error);
  }

  const quota = data as GammaQuotaResponse | null;
  if (quota === null) {
    throw new ApiError("No quota information was returned.", "empty_result");
  }

  return {
    used: quota.used ?? 0,
    limit: quota.limit ?? 0,
    remaining: quota.remaining ?? 0,
    exceeded: quota.exceeded ?? false,
    planType: typeof quota.plan_type === "string" ? quota.plan_type : "free",
  };
}
