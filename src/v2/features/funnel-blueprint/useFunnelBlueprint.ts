/**
 * @file Funnel Blueprint React Query bindings.
 * @layer feature:funnel-blueprint (hooks)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Reads (projects, single project, sections, competitors, entitlement) are
 * queries; create/generate/delete are mutations (user-triggered side effects).
 * Conditional queries use `skipToken`, never `enabled` + non-null assertions.
 * Keys stay under the shared ["v2", "funnelBlueprint", ...] namespace.
 */
import {
  skipToken,
  useMutation,
  useQuery,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import {
  createProject,
  deleteProject,
  fetchCompetitors,
  fetchEntitlement,
  fetchProject,
  fetchProjects,
  fetchSections,
  generateBlueprint,
  type BlueprintEntitlement,
  type Competitor,
  type CreateProjectInput,
  type FunnelProject,
  type FunnelSection,
} from "./api";

/** Namespaced React Query keys for the funnel-blueprint feature. */
export const funnelBlueprintKeys = {
  /** Root key for every funnel-blueprint entry. */
  root: ["v2", "funnelBlueprint"] as const,
  /** Entitlement query key for a user. */
  entitlement: (userId: string) => ["v2", "funnelBlueprint", "entitlement", userId] as const,
  /** Projects list query key for a user. */
  projects: (userId: string) => ["v2", "funnelBlueprint", "projects", userId] as const,
  /** Single-project query key. */
  project: (projectId: string) => ["v2", "funnelBlueprint", "project", projectId] as const,
  /** Sections query key for a project. */
  sections: (projectId: string) => ["v2", "funnelBlueprint", "sections", projectId] as const,
  /** Competitors query key for a user. */
  competitors: (userId: string) => ["v2", "funnelBlueprint", "competitors", userId] as const,
  /** Mutation key for creating a project. */
  create: ["v2", "funnelBlueprint", "create"] as const,
  /** Mutation key for generating a blueprint. */
  generate: ["v2", "funnelBlueprint", "generate"] as const,
  /** Mutation key for deleting a project. */
  delete: ["v2", "funnelBlueprint", "delete"] as const,
};

/** Reads whether the user (when known) may use the blueprint tool. */
export function useEntitlement(
  userId: string | undefined,
): UseQueryResult<BlueprintEntitlement> {
  return useQuery({
    queryKey: funnelBlueprintKeys.entitlement(userId ?? "anonymous"),
    queryFn: userId === undefined ? skipToken : () => fetchEntitlement(userId),
  });
}

/** Lists the user's projects (skipped until the user id is known). */
export function useProjects(userId: string | undefined): UseQueryResult<FunnelProject[]> {
  return useQuery({
    queryKey: funnelBlueprintKeys.projects(userId ?? "anonymous"),
    queryFn: userId === undefined ? skipToken : () => fetchProjects(userId),
  });
}

/** Fetches a single project (skipped until an id is selected). */
export function useProject(projectId: string | null): UseQueryResult<FunnelProject | null> {
  return useQuery({
    queryKey: funnelBlueprintKeys.project(projectId ?? "none"),
    queryFn: projectId === null ? skipToken : () => fetchProject(projectId),
  });
}

/**
 * Fetches sections for a completed project. Skipped until an id is selected and
 * the project has completed generation (matching the v1 gating).
 */
export function useSections(
  projectId: string | null,
  enabled: boolean,
): UseQueryResult<FunnelSection[]> {
  return useQuery({
    queryKey: funnelBlueprintKeys.sections(projectId ?? "none"),
    queryFn: projectId === null || !enabled ? skipToken : () => fetchSections(projectId),
  });
}

/** Lists the user's competitors for the wizard grid. */
export function useCompetitors(userId: string | undefined): UseQueryResult<Competitor[]> {
  return useQuery({
    queryKey: funnelBlueprintKeys.competitors(userId ?? "anonymous"),
    queryFn: userId === undefined ? skipToken : () => fetchCompetitors(userId),
  });
}

/** Mutation that creates a draft project from a wizard brief. */
export function useCreateProject(
  userId: string,
): UseMutationResult<FunnelProject, Error, CreateProjectInput> {
  return useMutation({
    mutationKey: funnelBlueprintKeys.create,
    mutationFn: (input: CreateProjectInput) => createProject(userId, input),
  });
}

/** Mutation that generates a blueprint for a project. */
export function useGenerateBlueprint(): UseMutationResult<undefined, Error, FunnelProject> {
  return useMutation<undefined, Error, FunnelProject>({
    mutationKey: funnelBlueprintKeys.generate,
    mutationFn: async (project) => {
      await generateBlueprint(project);
      return undefined;
    },
  });
}

/** Mutation that deletes a project by id. */
export function useDeleteProject(): UseMutationResult<undefined, Error, string> {
  return useMutation<undefined, Error, string>({
    mutationKey: funnelBlueprintKeys.delete,
    mutationFn: async (projectId) => {
      await deleteProject(projectId);
      return undefined;
    },
  });
}
