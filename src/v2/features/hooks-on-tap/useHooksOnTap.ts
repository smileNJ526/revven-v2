/**
 * @file Hooks On Tap React Query bindings.
 * @layer feature:hooks-on-tap (hooks)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Generation is a mutation (a user-triggered side effect), not a query, so it
 * is intentionally uncached — each run is a fresh request. Keys stay under the
 * shared ["v2", ...] namespace for devtools/inspection parity with queries.
 */
import { useMutation, type UseMutationResult } from "@tanstack/react-query";
import { generateHooks, type Hook, type HookInput } from "./api";

/** Namespaced React Query keys for the hooks-on-tap feature. */
export const hooksOnTapKeys = {
  /** Root key for every hooks-on-tap entry. */
  root: ["v2", "hooksOnTap"] as const,
  /** Mutation key for a generate run. */
  generate: ["v2", "hooksOnTap", "generate"] as const,
};

/** Mutation that generates marketing hooks from a {@link HookInput} brief. */
export function useGenerateHooks(): UseMutationResult<Hook[], Error, HookInput> {
  return useMutation<Hook[], Error, HookInput>({
    mutationKey: hooksOnTapKeys.generate,
    mutationFn: generateHooks,
  });
}
