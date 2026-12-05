/**
 * @file Infographic Generator React Query bindings.
 * @layer feature:infographic-generator (hooks)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Generation and regeneration are mutations (user-triggered side effects), not
 * queries, so they are intentionally uncached — each run is a fresh request.
 * Keys stay under the shared ["v2", ...] namespace for devtools/inspection
 * parity with queries.
 */
import { useMutation, type UseMutationResult } from "@tanstack/react-query";
import {
  generateInfographic,
  renderInfographic,
  type InfographicInput,
  type InfographicResult,
  type RegenerateInput,
} from "./api";

/** Namespaced React Query keys for the infographic-generator feature. */
export const infographicGeneratorKeys = {
  /** Root key for every infographic-generator entry. */
  root: ["v2", "infographicGenerator"] as const,
  /** Mutation key for a full generate run (extract + render). */
  generate: ["v2", "infographicGenerator", "generate"] as const,
  /** Mutation key for a re-render from already-extracted content. */
  regenerate: ["v2", "infographicGenerator", "regenerate"] as const,
};

/** Mutation that runs the full generate flow from an {@link InfographicInput}. */
export function useGenerateInfographic(): UseMutationResult<
  InfographicResult,
  Error,
  InfographicInput
> {
  return useMutation<InfographicResult, Error, InfographicInput>({
    mutationKey: infographicGeneratorKeys.generate,
    mutationFn: generateInfographic,
  });
}

/** Mutation that re-renders an infographic from a {@link RegenerateInput}. */
export function useRegenerateInfographic(): UseMutationResult<
  string,
  Error,
  RegenerateInput
> {
  return useMutation<string, Error, RegenerateInput>({
    mutationKey: infographicGeneratorKeys.regenerate,
    mutationFn: renderInfographic,
  });
}
