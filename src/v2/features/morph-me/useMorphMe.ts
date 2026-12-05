/**
 * @file Morph Me React Query bindings + query-key registry.
 * @layer feature:morph-me (hooks)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * The style list is a read (query); a transformation is a user-triggered side
 * effect (mutation), so it is intentionally uncached — each run is a fresh
 * request. Keys stay under the shared ["v2", ...] namespace for devtools parity.
 */
import { useMutation, useQuery, type UseMutationResult, type UseQueryResult } from "@tanstack/react-query";
import { fetchMorphStyles, morphImage, type MorphInput, type MorphResult, type MorphStyle } from "./api";

/** Namespaced React Query keys for the morph-me feature. */
export const morphMeKeys = {
  /** Root key for every morph-me entry. */
  root: ["v2", "morphMe"] as const,
  /** Query key for the active style list. */
  styles: ["v2", "morphMe", "styles"] as const,
  /** Mutation key for a morph run. */
  morph: ["v2", "morphMe", "morph"] as const,
};

/** Query for the active morph styles, in display order. */
export function useMorphStyles(): UseQueryResult<MorphStyle[]> {
  return useQuery({
    queryKey: morphMeKeys.styles,
    queryFn: fetchMorphStyles,
    staleTime: 5 * 60_000,
  });
}

/** Mutation that transforms a selfie from a {@link MorphInput} brief. */
export function useMorphImage(): UseMutationResult<MorphResult, Error, MorphInput> {
  return useMutation<MorphResult, Error, MorphInput>({
    mutationKey: morphMeKeys.morph,
    mutationFn: morphImage,
  });
}
