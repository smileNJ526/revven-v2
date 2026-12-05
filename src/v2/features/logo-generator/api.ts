/**
 * @file Logo Generator service: calls the `generate-logo` edge function and
 *   returns typed logos, normalizing every failure to {@link ApiError}.
 * @layer feature:logo-generator (api)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * The ONLY logo-generator module that touches `@/shared/supabase`. The
 * `generate-logo` edge function reports EVERY failure (bad input 400, rate
 * limit 429, payment 402, provider outage/timeout 5xx) as a non-2xx status with
 * a `{ error }` JSON body. `@supabase/functions-js` collapses those into an
 * error result with `data: null` and the raw {@link Response} on `response`, so
 * the human-readable reason must be read from `response.json()` — otherwise the
 * caller only sees the library's generic "non-2xx status code" message.
 */
import { supabase } from "@/shared/supabase";
import { ApiError, toApiError } from "@/v2/api/errors";

/** A complete brief for a single logo generation request. */
export interface LogoInput {
  /** Company/brand name (required, enforced by the form). */
  readonly companyName: string;
  /** Industry the brand operates in (required). */
  readonly industry: string;
  /** Optional tagline shown under the mark. */
  readonly tagline: string;
  /** Visual style key (required, one of the STYLES options). */
  readonly style: string;
  /** Primary brand color hex, or null when AI picks colors. */
  readonly primaryColor: string | null;
  /** Secondary brand color hex, or null when AI picks colors. */
  readonly secondaryColor: string | null;
  /** Whether the model should choose the palette. */
  readonly aiPickColors: boolean;
  /** Logo type (text/icon/combination). */
  readonly iconStyle: string;
  /** Free-form extra requirements. */
  readonly additionalDetails: string;
  /** Output aspect ratio (one of the ASPECT_RATIOS options). */
  readonly aspectRatio: string;
  /** Number of variations to generate. */
  readonly variationCount: number;
  /** Whether AI rewrites the prompt for better results. */
  readonly useAIEnhancement: boolean;
}

/** A single generated logo ready to preview and download. */
export interface GeneratedLogo {
  /** URL of the generated PNG asset. */
  readonly png: string;
  /** URL of the generated SVG asset, or null when unavailable. */
  readonly svg: string | null;
}

/** The outcome of a logo generation run. */
export interface LogoResult {
  /** The generated logos (at least one on success). */
  readonly logos: readonly GeneratedLogo[];
  /** Optional confirmation message from the edge function. */
  readonly message: string;
}

const GENERATE_LOGO_FUNCTION = "generate-logo";

/**
 * Success body of the `generate-logo` edge function. Failures are NOT returned
 * here — the function signals them with a non-2xx status and a `{ error }` body.
 */
interface GenerateLogoResponse {
  readonly logos?: readonly { readonly png?: string; readonly svg?: string | null }[];
  readonly message?: string;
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
 * Normalizes a failed `generate-logo` invocation into an {@link ApiError}.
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
        return new ApiError(message, "generate_logo_error");
      }
    } catch {
      // Body missing or not JSON — fall through to the generic normalization.
    }
  }
  return toApiError(error);
}

/** Narrows a raw response logo into a typed {@link GeneratedLogo}, or null. */
function toLogo(raw: { readonly png?: string; readonly svg?: string | null }): GeneratedLogo | null {
  if (typeof raw.png !== "string" || raw.png === "") {
    return null;
  }
  return {
    png: raw.png,
    svg: typeof raw.svg === "string" && raw.svg !== "" ? raw.svg : null,
  };
}

/**
 * Generates logos for `input` via the `generate-logo` edge function.
 * Throws {@link ApiError} on any failure (edge error, empty/missing result).
 */
export async function generateLogo(input: LogoInput): Promise<LogoResult> {
  const body: Record<string, unknown> = {
    companyName: input.companyName.trim(),
    industry: input.industry,
    tagline: input.tagline,
    style: input.style,
    primaryColor: input.aiPickColors ? null : input.primaryColor,
    secondaryColor: input.aiPickColors ? null : input.secondaryColor,
    aiPickColors: input.aiPickColors,
    iconStyle: input.iconStyle,
    additionalDetails: input.additionalDetails,
    aspectRatio: input.aspectRatio,
    variationCount: input.variationCount,
    useAIEnhancement: input.useAIEnhancement,
  };

  // `@supabase/functions-js` types the failure branch's `error` as `any`, which
  // trips no-unsafe-assignment on destructure. Narrow the response to a clean
  // shape so downstream handling stays fully type-safe.
  const { data, error, response } = (await supabase.functions.invoke<GenerateLogoResponse>(
    GENERATE_LOGO_FUNCTION,
    { body },
  )) as { data: GenerateLogoResponse | null; error: unknown; response?: Response };

  if (error !== null) {
    throw await toEdgeFunctionError(error, response);
  }

  const rawLogos = data?.logos;
  const logos =
    rawLogos === undefined
      ? []
      : rawLogos.map(toLogo).filter((logo): logo is GeneratedLogo => logo !== null);

  if (data === null || logos.length === 0) {
    throw new ApiError("No logos were returned. Try again.", "empty_result");
  }

  return {
    logos,
    message:
      typeof data.message === "string" && data.message !== ""
        ? data.message
        : "Logos generated and saved to My Library!",
  };
}
