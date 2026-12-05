/**
 * @file Gamma React Query bindings (generate mutation + quota query).
 * @layer feature:gamma (hooks)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Generation is a mutation (a user-triggered side effect that also polls), not a
 * query, so it is intentionally uncached — each run is a fresh request. The
 * quota is a read, so it is a query keyed by user id. Keys stay under the shared
 * ["v2", ...] namespace for devtools/inspection parity.
 */
import { skipToken, useMutation, useQuery } from "@tanstack/react-query";
import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import {
  fetchGammaQuota,
  generateGamma,
  type GammaInput,
  type GammaQuota,
  type GammaResult,
} from "./api";

/** Namespaced React Query keys for the gamma feature. */
export const gammaKeys = {
  /** Root key for every gamma entry. */
  root: ["v2", "gamma"] as const,
  /** Mutation key for a generate run. */
  generate: ["v2", "gamma", "generate"] as const,
  /** Query key for a user's quota. */
  quota: (userId: string): readonly string[] => ["v2", "gamma", "quota", userId],
};

/** Mutation that generates a presentation from a {@link GammaInput} brief. */
export function useGenerateGamma(): UseMutationResult<GammaResult, Error, GammaInput> {
  return useMutation<GammaResult, Error, GammaInput>({
    mutationKey: gammaKeys.generate,
    mutationFn: (input) => generateGamma(input),
  });
}

/** Query that reads the current Gamma quota for `userId` (skipped when signed out). */
export function useGammaQuota(userId: string | null): UseQueryResult<GammaQuota> {
  return useQuery<GammaQuota>({
    queryKey: userId === null ? gammaKeys.quota("anonymous") : gammaKeys.quota(userId),
    queryFn: userId === null ? skipToken : () => fetchGammaQuota(userId),
  });
}
