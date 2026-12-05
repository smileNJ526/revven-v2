/**
 * @file Logo Generator React Query bindings.
 * @layer feature:logo-generator (hooks)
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
import { generateLogo, type LogoInput, type LogoResult } from "./api";

/** Namespaced React Query keys for the logo-generator feature. */
export const logoGeneratorKeys = {
  /** Root key for every logo-generator entry. */
  root: ["v2", "logoGenerator"] as const,
  /** Mutation key for a generate run. */
  generate: ["v2", "logoGenerator", "generate"] as const,
};

/** Mutation that generates logos from a {@link LogoInput} brief. */
export function useGenerateLogo(): UseMutationResult<LogoResult, Error, LogoInput> {
  return useMutation<LogoResult, Error, LogoInput>({
    mutationKey: logoGeneratorKeys.generate,
    mutationFn: generateLogo,
  });
}
