/**
 * @file Newsletter Generator React Query bindings.
 * @layer feature:newsletter-generator (hooks)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Reads (projects, knowledge bases) are queries; writes (create/update/delete)
 * and the two generation side effects (fetch news, generate draft) are
 * mutations. Mutations that change the project list invalidate the projects
 * query so the UI stays fresh. Keys stay under the shared ["v2", ...] namespace.
 */
import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import {
  createProject,
  deleteProject,
  fetchNews,
  generateNewsletter,
  listKnowledgeBases,
  listProjects,
  updateProject,
  type FetchNewsInput,
  type GenerateNewsletterInput,
  type KnowledgeBaseOption,
  type NewsArticle,
  type NewsletterProject,
  type NewsletterProjectInput,
} from "./api";

/** Namespaced React Query keys for the newsletter-generator feature. */
export const newsletterGeneratorKeys = {
  /** Root key for every newsletter-generator entry. */
  root: ["v2", "newsletterGenerator"] as const,
  /** Query key for the project list. */
  projects: ["v2", "newsletterGenerator", "projects"] as const,
  /** Query key for the knowledge-base list. */
  knowledgeBases: ["v2", "newsletterGenerator", "knowledgeBases"] as const,
};

/** Query for the current user's newsletter projects. */
export function useProjects(): UseQueryResult<readonly NewsletterProject[]> {
  return useQuery<readonly NewsletterProject[]>({
    queryKey: newsletterGeneratorKeys.projects,
    queryFn: listProjects,
  });
}

/** Query for the current user's knowledge bases (id + name). */
export function useKnowledgeBases(): UseQueryResult<readonly KnowledgeBaseOption[]> {
  return useQuery<readonly KnowledgeBaseOption[]>({
    queryKey: newsletterGeneratorKeys.knowledgeBases,
    queryFn: listKnowledgeBases,
  });
}

/** Mutation that creates a project, then refreshes the project list. */
export function useCreateProject(): UseMutationResult<
  NewsletterProject,
  Error,
  NewsletterProjectInput
> {
  const queryClient = useQueryClient();
  return useMutation<NewsletterProject, Error, NewsletterProjectInput>({
    mutationKey: ["v2", "newsletterGenerator", "createProject"],
    mutationFn: createProject,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: newsletterGeneratorKeys.projects });
    },
  });
}

/** Mutation that updates a project by id, then refreshes the project list. */
export function useUpdateProject(): UseMutationResult<
  NewsletterProject,
  Error,
  { id: string; input: NewsletterProjectInput }
> {
  const queryClient = useQueryClient();
  return useMutation<NewsletterProject, Error, { id: string; input: NewsletterProjectInput }>({
    mutationKey: ["v2", "newsletterGenerator", "updateProject"],
    mutationFn: ({ id, input }) => updateProject(id, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: newsletterGeneratorKeys.projects });
    },
  });
}

/** Mutation that deletes a project by id, then refreshes the project list. */
export function useDeleteProject(): UseMutationResult<void, Error, string> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["v2", "newsletterGenerator", "deleteProject"],
    mutationFn: deleteProject,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: newsletterGeneratorKeys.projects });
    },
  });
}

/** Mutation that fetches news articles for a query + date range. */
export function useFetchNews(): UseMutationResult<readonly NewsArticle[], Error, FetchNewsInput> {
  return useMutation<readonly NewsArticle[], Error, FetchNewsInput>({
    mutationKey: ["v2", "newsletterGenerator", "fetchNews"],
    mutationFn: fetchNews,
  });
}

/** Mutation that generates a newsletter draft from selected articles. */
export function useGenerateNewsletter(): UseMutationResult<
  string,
  Error,
  GenerateNewsletterInput
> {
  return useMutation<string, Error, GenerateNewsletterInput>({
    mutationKey: ["v2", "newsletterGenerator", "generate"],
    mutationFn: generateNewsletter,
  });
}
