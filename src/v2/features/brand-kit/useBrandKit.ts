/**
 * @file Brand Kit React Query bindings.
 * @layer feature:brand-kit (hooks)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Generating an asset is a user-triggered side effect (a mutation), not a
 * query, so it is intentionally uncached — the page drives the batch, calling
 * `mutateAsync` once per asset. Keys stay under the shared ["v2", ...] namespace
 * for devtools/inspection parity with queries.
 */
import { useMutation, type UseMutationResult } from "@tanstack/react-query";
import { generateBrandAsset, type GenerateAssetRequest } from "./api";

/** Namespaced React Query keys for the brand-kit feature. */
export const brandKitKeys = {
  /** Root key for every brand-kit entry. */
  root: ["v2", "brandKit"] as const,
  /** Mutation key for a single-asset generate run. */
  generate: ["v2", "brandKit", "generate"] as const,
};

/** Mutation that generates one brand asset from a {@link GenerateAssetRequest}. */
export function useGenerateBrandAsset(): UseMutationResult<string, Error, GenerateAssetRequest> {
  return useMutation<string, Error, GenerateAssetRequest>({
    mutationKey: brandKitKeys.generate,
    mutationFn: generateBrandAsset,
  });
}
