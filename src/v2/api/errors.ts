/**
 * @file Normalized error type for the v2 data layer.
 * @layer api
 *
 * Allowed imports: @/v2/* (api layer only), @/shared/*, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Every v2 service function throws {@link ApiError} — never raw supabase/fetch
 * failures — so UI code narrows failures with one `instanceof ApiError` check.
 */

/** Normalized failure thrown by every v2 service function. */
export class ApiError extends Error {
  /** Machine-readable code, e.g. a PostgREST code; "unknown" when absent. */
  readonly code: string;

  // `code` is assigned in the body, not via a constructor parameter property:
  // erasableSyntaxOnly (tsconfig.v2.json) bans non-erasable TS syntax.
  constructor(message: string, code = "unknown") {
    super(message);
    this.name = "ApiError";
    this.code = code;
  }
}

/** Narrows values that carry a string `message` (PostgrestError, Error, ...). */
function hasMessage(value: unknown): value is { message: string; code?: unknown } {
  return (
    typeof value === "object" &&
    value !== null &&
    "message" in value &&
    typeof (value as { message: unknown }).message === "string"
  );
}

/**
 * Coerces any thrown/returned failure into an {@link ApiError}.
 *
 * @remarks PostgrestError-shaped objects keep their `code`; plain Errors are
 * wrapped with code "unknown"; everything else becomes a generic ApiError.
 */
export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) {
    return err;
  }
  if (hasMessage(err)) {
    const code = typeof err.code === "string" && err.code !== "" ? err.code : "unknown";
    return new ApiError(err.message, code);
  }
  return new ApiError("Unexpected error");
}
