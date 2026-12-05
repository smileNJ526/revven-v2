/**
 * @file News-Jacking YouTube React Query bindings.
 * @layer feature:news-jacking-youtube (hooks)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * News search and script generation are mutations (user-triggered side effects),
 * not queries, so they are intentionally uncached — each run is a fresh request.
 * Project and brand-voice reads are queries, gated with `skipToken` until a
 * userId exists. Keys stay under the shared ["v2", ...] namespace for
 * devtools/inspection parity.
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
  createProject,
  fetchBrandVoices,
  fetchProjects,
  generateScript,
  searchNews,
  type BrandVoiceOption,
  type CreateProjectInput,
  type GeneratedScript,
  type GenerateScriptInput,
  type NewsArticle,
  type NewsSearchInput,
  type YouTubeScriptProject,
} from "./api";

/** Namespaced React Query keys for the news-jacking feature. */
export const newsJackingKeys = {
  /** Root key for every news-jacking entry. */
  root: ["v2", "newsJacking"] as const,
  /** Query key for a user's projects list. */
  projects: (userId: string) => ["v2", "newsJacking", "projects", userId] as const,
  /** Query key for a user's brand voices. */
  brandVoices: (userId: string) => ["v2", "newsJacking", "brandVoices", userId] as const,
  /** Mutation key for a news search. */
  search: ["v2", "newsJacking", "search"] as const,
  /** Mutation key for a script generation run. */
  generate: ["v2", "newsJacking", "generate"] as const,
  /** Mutation key for creating a project. */
  createProject: ["v2", "newsJacking", "createProject"] as const,
};

/** Query for the signed-in user's projects (idle until `userId` exists). */
export function useProjects(
  userId: string | undefined,
): UseQueryResult<readonly YouTubeScriptProject[]> {
  return useQuery({
    queryKey: newsJackingKeys.projects(userId ?? "anon"),
    queryFn: userId !== undefined ? () => fetchProjects(userId) : skipToken,
  });
}

/** Query for the signed-in user's brand voices (idle until `userId` exists). */
export function useBrandVoices(
  userId: string | undefined,
): UseQueryResult<readonly BrandVoiceOption[]> {
  return useQuery({
    queryKey: newsJackingKeys.brandVoices(userId ?? "anon"),
    queryFn: userId !== undefined ? () => fetchBrandVoices(userId) : skipToken,
  });
}

/** Mutation that searches for trending news articles. */
export function useSearchNews(): UseMutationResult<readonly NewsArticle[], Error, NewsSearchInput> {
  return useMutation<readonly NewsArticle[], Error, NewsSearchInput>({
    mutationKey: newsJackingKeys.search,
    mutationFn: searchNews,
  });
}

/** Mutation that generates a YouTube script from a brief. */
export function useGenerateScript(): UseMutationResult<GeneratedScript, Error, GenerateScriptInput> {
  return useMutation<GeneratedScript, Error, GenerateScriptInput>({
    mutationKey: newsJackingKeys.generate,
    mutationFn: generateScript,
  });
}

/** Mutation that creates a project, invalidating the owner's projects list. */
export function useCreateProject(): UseMutationResult<
  YouTubeScriptProject,
  Error,
  CreateProjectInput
> {
  const queryClient = useQueryClient();
  return useMutation<YouTubeScriptProject, Error, CreateProjectInput>({
    mutationKey: newsJackingKeys.createProject,
    mutationFn: createProject,
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: newsJackingKeys.projects(variables.userId),
      });
    },
  });
}
