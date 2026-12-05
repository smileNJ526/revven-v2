/**
 * Shared error unwrapping for Supabase edge-function calls.
 *
 * `supabase.functions.invoke` reports a non-2xx response as a
 * `FunctionsHttpError` whose `context` is the raw `Response`. The useful
 * message is the `{ error }` body our functions return, not the generic
 * "Edge Function returned a non-2xx status code" on the Error itself.
 */

/** Pulls the human-readable message out of an edge-function failure. */
export async function edgeErrorMessage(
  error: unknown,
  fallback = "Something went wrong. Try again.",
): Promise<string> {
  const context = (error as { context?: unknown } | null)?.context;

  if (context instanceof Response) {
    try {
      const body: unknown = await context.json();
      if (typeof body === "object" && body !== null && "error" in body) {
        const message = (body as { error: unknown }).error;
        if (typeof message === "string" && message !== "") return message;
      }
    } catch {
      // Body missing or not JSON — fall through to the generic message.
    }
  }

  if (error instanceof Error && error.message !== "") return error.message;
  return fallback;
}
