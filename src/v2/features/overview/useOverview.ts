/**
 * @file Overview query hook + key registry.
 * @layer feature:overview (hooks)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import { skipToken, useQuery, type UseQueryResult } from "@tanstack/react-query";
import { fetchWorkOverview, type WorkOverview } from "./api";

/** Query keys for the overview feature (convention: ["v2", <feature>, ...]). */
export const overviewKeys = {
  root: ["v2", "overview"] as const,
  forUser: (userId: string) => ["v2", "overview", userId] as const,
};

/**
 * The signed-in user's work overview; idle (skipToken) until userId exists.
 */
export function useWorkOverview(userId: string | undefined): UseQueryResult<WorkOverview> {
  return useQuery({
    queryKey: overviewKeys.forUser(userId ?? "anonymous"),
    queryFn: userId ? () => fetchWorkOverview(userId) : skipToken,
    staleTime: 60_000,
  });
}
