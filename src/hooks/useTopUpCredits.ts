/**
 * Video-credit balance + top-up checkout bindings for the legacy /v2 UI.
 *
 * Distinct from `useVideoCredits`, which only derives the MONTHLY allowance
 * (roles + plan limit + usage_logs) for the creator tabs. This hook reads the
 * authoritative `get_my_video_credits` RPC, which also reports durable
 * PURCHASED credits, and starts a Stripe Checkout for buying more.
 *
 * Deliberate duplicate of `src/v2/features/top-up/{api,useTopUp}.ts`: the
 * enforced import boundary ("v1 code must not depend on v2") prevents sharing
 * one module across the legacy /v2 UI and the /v2next foundation. Removed at
 * cutover.
 *
 * The RPC is scoped to `auth.uid()` server-side — a caller can only ever read
 * their own balance. `create-credit-checkout` recomputes the price server-side
 * and reports failures as a non-2xx `{ error }` body.
 */
import { useMutation, useQuery, type UseMutationResult, type UseQueryResult } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** The caller's current video-credit standing. */
export interface CreditSummary {
  /** Admin/Beast get unlimited video — no purchase needed. */
  isUnlimited: boolean;
  /** Recurring monthly allowance. */
  monthlyLimit: number;
  /** Monthly allowance already used (capped at the limit). */
  monthlyUsed: number;
  /** Monthly allowance still available this month. */
  monthlyRemaining: number;
  /** Durable purchased credits (never expire). */
  purchasedCredits: number;
  /** ISO timestamp when the monthly allowance resets. */
  nextResetAt: string | null;
}

/** A request to start a credit checkout — either a fixed pack or a custom amount. */
export type CheckoutRequest = { pack: string } | { credits: number };

// The RPC is not in the generated Supabase types, so narrow the client to a
// minimal typed surface via a single controlled cast (avoids `any`).
type RpcClient = {
  rpc: (
    name: string,
    args?: Record<string, unknown>,
  ) => Promise<{ data: unknown; error: { message?: string } | null }>;
};

function readNumber(source: Record<string, unknown>, key: string, fallback: number): number {
  const value = source[key];
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/** Fetches the caller's credit balance. */
export async function fetchCreditSummary(): Promise<CreditSummary> {
  const client = supabase as unknown as RpcClient;
  const { data, error } = await client.rpc("get_my_video_credits");

  if (error) {
    throw new Error(error.message || "Could not read your credit balance.");
  }
  if (typeof data !== "object" || data === null) {
    throw new Error("Could not read your credit balance.");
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

/**
 * Pulls the human-readable message out of an edge-function failure. Non-2xx
 * responses arrive as a FunctionsHttpError whose `context` is the Response.
 */
async function edgeErrorMessage(error: unknown): Promise<string> {
  const context = (error as { context?: unknown } | null)?.context;
  if (context instanceof Response) {
    try {
      const body: unknown = await context.json();
      if (typeof body === "object" && body !== null && "error" in body) {
        const message = (body as { error: unknown }).error;
        if (typeof message === "string" && message !== "") return message;
      }
    } catch {
      // Body missing or not JSON — fall through.
    }
  }
  if (error instanceof Error && error.message !== "") return error.message;
  return "Could not start checkout. Try again.";
}

/**
 * Starts a one-time credit checkout and returns the Stripe Checkout URL to
 * redirect to. The return URLs are derived from the CURRENT location, so a
 * purchase started from /v2/top-up comes back to /v2/top-up.
 */
export async function createCreditCheckout(request: CheckoutRequest): Promise<string> {
  const returnBase = `${window.location.origin}${window.location.pathname}`;

  const { data, error } = await supabase.functions.invoke<{ url?: string; session_id?: string }>(
    "create-credit-checkout",
    {
      body: {
        ...request,
        success_url: `${returnBase}?credits=success&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${returnBase}?credits=canceled`,
      },
    },
  );

  if (error) {
    throw new Error(await edgeErrorMessage(error));
  }

  const url = data?.url;
  if (typeof url !== "string" || url === "") {
    throw new Error("Checkout could not be started. Try again.");
  }
  return url;
}

/** Query for the caller's current video-credit balance. */
export function useCreditSummary(): UseQueryResult<CreditSummary> {
  return useQuery({
    queryKey: ["topUpCredits", "summary"],
    queryFn: fetchCreditSummary,
    staleTime: 1000 * 30,
  });
}

/** Mutation that starts a credit checkout and returns the Stripe Checkout URL. */
export function useCreateCreditCheckout(): UseMutationResult<string, Error, CheckoutRequest> {
  return useMutation({
    mutationKey: ["topUpCredits", "checkout"],
    mutationFn: createCreditCheckout,
  });
}
