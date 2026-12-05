/**
 * @file Profile query hooks + query-key registry.
 * @layer feature:profile (hooks)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Hooks own everything React-Query-shaped (keys, staleness, enabling); they
 * call the sibling service and never touch `@/shared/supabase` directly.
 */
import { skipToken, useQuery, type UseQueryResult } from "@tanstack/react-query";
import { fetchProfileSummary, type ProfileSummary } from "./api";

/**
 * Query keys for the profile feature.
 *
 * @remarks Convention: `["v2", <feature>, ...params]`. The "v2" prefix keeps
 * v2 cache entries out of v1's unnamespaced keys — v1's AuthContext
 * invalidates `["profile"]` on sign-in, and v2 keys are immune by construction.
 */
export const profileKeys = {
  root: ["v2", "profile"] as const,
  summary: (userId: string) => ["v2", "profile", "summary", userId] as const,
};

/**
 * The signed-in user's profile summary.
 *
 * @param userId - Pass `user?.id`; while `undefined`, the query stays idle
 * (`skipToken`) instead of firing with a fake id or a non-null assertion.
 */
export function useProfileSummary(
  userId: string | undefined,
): UseQueryResult<ProfileSummary | null> {
  return useQuery({
    queryKey: profileKeys.summary(userId ?? "anonymous"),
    queryFn: userId ? () => fetchProfileSummary(userId) : skipToken,
    staleTime: 60_000,
  });
}
