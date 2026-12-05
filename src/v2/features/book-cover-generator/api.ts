/**
 * @file Book Cover Generator service: renders a cover image via the
 *   `generate-book-cover` edge function, normalizing every failure to
 *   {@link ApiError}.
 * @layer feature:book-cover-generator (api)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * The ONLY book-cover-generator module that touches `@/shared/supabase`. The
 * edge function reports EVERY failure (bad input 400, content-policy decline
 * 400, rate limit 429, payment 402, provider outage 5xx) as a non-2xx status
 * with a `{ error }` JSON body. `@supabase/functions-js` collapses those into an
 * error result with `data: null` and the raw {@link Response} on `response`, so
 * the human-readable reason must be read from `response.json()` — otherwise the
 * caller only sees the library's generic "non-2xx status code" message.
 */
import { supabase } from "@/shared/supabase";
import { ApiError, toApiError } from "@/v2/api/errors";

/** A complete brief for a single book-cover generation request. */
export interface BookCoverInput {
  /** Book title (required; enforced by the form). */
  readonly title: string;
  /** Author or pen name (optional). */
  readonly author: string;
  /** Selected genre. */
  readonly genre: string;
  /** Selected cover art style. */
  readonly style: string;
  /** Free-form extra direction for the artwork (optional). */
  readonly additionalDetails: string;
}

const GENERATE_FUNCTION = "generate-book-cover";

/** Success body of the `generate-book-cover` edge function. */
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

/**
 * Normalizes a failed edge invocation into an {@link ApiError}. Reads the raw
 * response body first (the only place the real message lives): every failure —
 * rate limit, payment, content-policy decline, provider outage — arrives as a
 * plain `{ error }` reason, surfaced verbatim under `code`. Anything unreadable
 * falls back to {@link toApiError} (network errors have no response at all).
 */
async function toEdgeFunctionError(
  error: unknown,
  response: Response | undefined,
  code: string,
): Promise<ApiError> {
  if (response !== undefined) {
    try {
      const body: unknown = await response.json();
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
 * Generates a book-cover image for `input` via the `generate-book-cover` edge
 * function and returns the image URL.
 * Throws {@link ApiError} on any failure (edge error, content policy, empty result).
 */
export async function generateBookCover(input: BookCoverInput): Promise<string> {
  const { data, error, response } = (await supabase.functions.invoke<GenerateResponse>(
    GENERATE_FUNCTION,
    {
      body: {
        title: input.title,
        author: input.author,
        genre: input.genre,
        style: input.style,
        additionalDetails: input.additionalDetails,
      },
    },
  )) as InvokeResult<GenerateResponse>;

  if (error !== null) {
    throw await toEdgeFunctionError(error, response, "generate_book_cover_error");
  }

  const imageUrl = data?.imageUrl;
  if (data === null || typeof imageUrl !== "string" || imageUrl === "") {
    throw new ApiError("No book cover was returned. Try again.", "empty_result");
  }

  return imageUrl;
}
