/**
 * @file Book Cover Generator React Query bindings.
 * @layer feature:book-cover-generator (hooks)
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
import { generateBookCover, type BookCoverInput } from "./api";

/** Namespaced React Query keys for the book-cover-generator feature. */
export const bookCoverGeneratorKeys = {
  /** Root key for every book-cover-generator entry. */
  root: ["v2", "bookCoverGenerator"] as const,
  /** Mutation key for a cover generation run. */
  generate: ["v2", "bookCoverGenerator", "generate"] as const,
};

/** Mutation that generates a book cover from a {@link BookCoverInput}. */
export function useGenerateBookCover(): UseMutationResult<string, Error, BookCoverInput> {
  return useMutation<string, Error, BookCoverInput>({
    mutationKey: bookCoverGeneratorKeys.generate,
    mutationFn: generateBookCover,
  });
}
