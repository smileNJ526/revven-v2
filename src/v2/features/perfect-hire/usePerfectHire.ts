/**
 * @file Perfect Hire React Query bindings.
 * @layer feature:perfect-hire (hooks)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Generation and deletion are mutations (user-triggered side effects); the
 * saved-list and single-posting reads are queries. Deleting a posting
 * invalidates the saved list so the UI stays fresh. Conditional queries use
 * `skipToken` (never `enabled` + `id!`). Keys stay under the shared
 * ["v2","perfectHire",...] namespace for cache isolation from v1.
 */
import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import {
  deleteHirePosting,
  fetchHirePosting,
  generateHirePosting,
  listHirePostings,
  type HirePosting,
  type PerfectHireInput,
  type PerfectHireResult,
} from "./api";

/** Namespaced React Query keys for the perfect-hire feature. */
export const perfectHireKeys = {
  /** Root key for every perfect-hire entry. */
  root: ["v2", "perfectHire"] as const,
  /** Query key for the saved-postings list, scoped to a user. */
  list: (userId: string) => ["v2", "perfectHire", "list", userId] as const,
  /** Query key for a single posting by id. */
  posting: (id: string) => ["v2", "perfectHire", "posting", id] as const,
};

/** Mutation that generates (and persists) a hire package from a brief. */
export function useGenerateHirePosting(): UseMutationResult<
  PerfectHireResult,
  Error,
  PerfectHireInput
> {
  return useMutation<PerfectHireResult, Error, PerfectHireInput>({
    mutationKey: ["v2", "perfectHire", "generate"],
    mutationFn: generateHirePosting,
  });
}

/**
 * Query for a single saved hire posting.
 *
 * @param id - The posting id; while `undefined`, the query stays idle
 * (`skipToken`) instead of firing with a fake id.
 */
export function useHirePosting(id: string | undefined): UseQueryResult<HirePosting> {
  return useQuery({
    queryKey: perfectHireKeys.posting(id ?? "none"),
    queryFn: id ? () => fetchHirePosting(id) : skipToken,
  });
}

/**
 * Query for the signed-in user's saved hire postings.
 *
 * @param userId - Pass `user?.id`; while `undefined`, the query stays idle.
 */
export function useHirePostings(
  userId: string | undefined,
): UseQueryResult<readonly HirePosting[]> {
  return useQuery({
    queryKey: perfectHireKeys.list(userId ?? "anonymous"),
    queryFn: userId ? () => listHirePostings(userId) : skipToken,
  });
}

/** Mutation that deletes a posting by id, then refreshes the saved list. */
export function useDeleteHirePosting(
  userId: string | undefined,
): UseMutationResult<void, Error, string> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["v2", "perfectHire", "delete"],
    mutationFn: deleteHirePosting,
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: perfectHireKeys.list(userId ?? "anonymous"),
      });
    },
  });
}
