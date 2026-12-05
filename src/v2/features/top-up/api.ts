/**
 * @file Top Up service: reads the caller's video-credit balance and starts a
 *   one-time Stripe Checkout for buying credits. Normalizes failures to ApiError.
 * @layer feature:top-up (api)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * The ONLY top-up module that touches `@/shared/supabase`. The credit balance
 * comes from the `get_my_video_credits` RPC (auth.uid()-scoped, so a caller only
 * ever sees their own). Checkout is created by the `create-credit-checkout` edge
 * function, which reports every failure as a non-2xx `{ error }` body.
 */
import { supabase } from "@/shared/supabase";
import { ApiError, toApiError } from "@/v2/api/errors";

/** The caller's current video-credit standing. */
export interface CreditSummary {
  /** Admin/Beast get unlimited video — no purchase needed. */
  readonly isUnlimited: boolean;
  /** Recurring monthly allowance. */
  readonly monthlyLimit: number;
  /** Monthly allowance already used (capped at the limit). */
  readonly monthlyUsed: number;
  /** Monthly allowance still available this month. */
  readonly monthlyRemaining: number;
  /** Durable purchased credits (never expire). */
  readonly purchasedCredits: number;
  /** ISO timestamp when the monthly allowance resets. */
  readonly nextResetAt: string | null;
}

/** A request to start a credit checkout — either a fixed pack or a custom amount. */
export type CheckoutRequest = { pack: string } | { credits: number };

// The RPC is not in the generated Supabase types, so narrow the client to a
// minimal typed surface via a single controlled cast (avoids `any`).
type RpcClient = {
  rpc: (
    name: string,
    args?: Record<string, unknown>,
  ) => Promise<{ data: unknown; error: { message?: string; code?: string } | null }>;
};

function readNumber(source: Record<string, unknown>, key: string, fallback: number): number {
  const value = source[key];
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/** Fetches the caller's credit balance. Throws {@link ApiError} on failure. */
export async function fetchCreditSummary(): Promise<CreditSummary> {
  const client = supabase as unknown as RpcClient;
  const { data, error } = await client.rpc("get_my_video_credits");

  if (error) {
    throw toApiError(error);
  }
  if (typeof data !== "object" || data === null) {
    throw new ApiError("Could not read your credit balance.", "empty_result");
  }

  const row = data as Record<string, unknown>;
  const nextReset = row.next_reset_at;
  return {
    isUnlimited: row.is_unlimited === true,
    monthlyLimit: readNumber(row, "monthly_limit", 0),
    monthlyUsed: readNumber(row, "monthly_used", 0),
    monthlyRemaining: readNumber(row, "monthly_remaining", 0),
    purchasedCredits: readNumber(row, "purchased_credits", 0),
    nextResetAt: typeof nextReset === "string" ? nextReset : null,
  };
}

/** Success body of `create-credit-checkout`. */
interface CheckoutResponse {
  readonly url?: string;
  readonly session_id?: string;
}

function extractErrorMessage(body: unknown): string | null {
  if (typeof body !== "object" || body === null || !("error" in body)) {
    return null;
  }
  const value = (body as { error: unknown }).error;
  return typeof value === "string" && value !== "" ? value : null;
}

async function toEdgeFunctionError(error: unknown, response: Response | undefined): Promise<ApiError> {
  if (response !== undefined) {
    try {
      const body: unknown = await response.json();
      const message = extractErrorMessage(body);
      if (message !== null) {
        return new ApiError(message, "checkout_error");
      }
    } catch {
      // Body missing or not JSON — fall through to generic normalization.
    }
  }
  return toApiError(error);
}

/**
 * Starts a one-time credit checkout and returns the Stripe Checkout URL the
 * caller should redirect to. Throws {@link ApiError} on any failure.
 */
export async function createCreditCheckout(request: CheckoutRequest): Promise<string> {
  const origin = window.location.origin;
  const returnBase = `${origin}${window.location.pathname}`;

  const { data, error, response } = (await supabase.functions.invoke<CheckoutResponse>(
    "create-credit-checkout",
    {
      body: {
        ...request,
        success_url: `${returnBase}?credits=success&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${returnBase}?credits=canceled`,
      },
    },
  )) as { data: CheckoutResponse | null; error: unknown; response?: Response };

  if (error !== null) {
    throw await toEdgeFunctionError(error, response);
  }

  const url = data?.url;
  if (typeof url !== "string" || url === "") {
    throw new ApiError("Checkout could not be started. Try again.", "empty_result");
  }
  return url;
}
