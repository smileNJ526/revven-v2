/**
 * @file Top Up React Query bindings.
 * @layer feature:top-up (hooks)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * The balance is a query (cached, refetchable after a purchase returns); the
 * checkout is a mutation (a user-triggered side effect). Keys stay under the
 * shared ["v2", ...] namespace for devtools/inspection parity.
 */
import {
  useMutation,
  useQuery,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import {
  createCreditCheckout,
  fetchCreditSummary,
  type CheckoutRequest,
  type CreditSummary,
} from "./api";

/** Namespaced React Query keys for the top-up feature. */
export const topUpKeys = {
  root: ["v2", "topUp"] as const,
  summary: ["v2", "topUp", "summary"] as const,
  checkout: ["v2", "topUp", "checkout"] as const,
};

/** Query for the caller's current video-credit balance. */
export function useCreditSummary(): UseQueryResult<CreditSummary> {
  return useQuery<CreditSummary>({
    queryKey: topUpKeys.summary,
    queryFn: fetchCreditSummary,
    staleTime: 1000 * 30,
  });
}

/** Mutation that starts a credit checkout and returns the Stripe Checkout URL. */
export function useCreateCreditCheckout(): UseMutationResult<string, Error, CheckoutRequest> {
  return useMutation<string, Error, CheckoutRequest>({
    mutationKey: topUpKeys.checkout,
    mutationFn: createCreditCheckout,
  });
}
