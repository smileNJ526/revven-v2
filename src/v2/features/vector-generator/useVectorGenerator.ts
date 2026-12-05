/**
 * @file Vector Generator React Query bindings.
 * @layer feature:vector-generator (hooks)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Generation is a mutation (a user-triggered side effect), not a query, so it is
 * intentionally uncached — each run is a fresh request. Keys stay under the
 * shared ["v2", ...] namespace for devtools/inspection parity with queries.
 */
import { useMutation, type UseMutationResult } from "@tanstack/react-query";
import { generateVector, type VectorInput, type VectorResult } from "./api";

/** Namespaced React Query keys for the vector-generator feature. */
export const vectorGeneratorKeys = {
  /** Root key for every vector-generator entry. */
  root: ["v2", "vectorGenerator"] as const,
  /** Mutation key for a generate run. */
  generate: ["v2", "vectorGenerator", "generate"] as const,
};

/** Mutation that generates a vector from a {@link VectorInput} brief. */
export function useGenerateVector(): UseMutationResult<VectorResult, Error, VectorInput> {
  return useMutation<VectorResult, Error, VectorInput>({
    mutationKey: vectorGeneratorKeys.generate,
    mutationFn: generateVector,
  });
}
