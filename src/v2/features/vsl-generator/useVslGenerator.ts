/**
 * @file VSL Generator React Query bindings (project reads + save/delete/generate mutations).
 * @layer feature:vsl-generator (hooks)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Hooks own everything React-Query-shaped (keys, staleness, enabling); they
 * call the sibling service and never touch `@/shared/supabase` directly. Reads
 * are queries; save/delete/generate are user-triggered mutations. Keys stay
 * under the shared ["v2", ...] namespace for devtools/inspection parity.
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
  deleteProject,
  fetchProjects,
  generateScript,
  saveProject,
  type GenerateScriptInput,
  type SaveProjectInput,
  type VslProject,
} from "./api";

/** Namespaced React Query keys for the vsl-generator feature. */
export const vslGeneratorKeys = {
  /** Root key for every vsl-generator entry. */
  root: ["v2", "vslGenerator"] as const,
  /** Query key for a user's project list. */
  projects: (userId: string) => ["v2", "vslGenerator", "projects", userId] as const,
  /** Mutation key for saving a project. */
  save: ["v2", "vslGenerator", "save"] as const,
  /** Mutation key for deleting a project. */
  remove: ["v2", "vslGenerator", "delete"] as const,
  /** Mutation key for a script generation/refinement run. */
  generate: ["v2", "vslGenerator", "generate"] as const,
};

/**
 * The signed-in user's VSL projects.
 *
 * @param userId - Pass `user?.id`; while `undefined`, the query stays idle
 * (`skipToken`) instead of firing with a fake id or a non-null assertion.
 */
export function useProjects(userId: string | undefined): UseQueryResult<readonly VslProject[]> {
  return useQuery({
    queryKey: vslGeneratorKeys.projects(userId ?? "anonymous"),
    queryFn: userId ? () => fetchProjects(userId) : skipToken,
    staleTime: 30_000,
  });
}

/** Mutation that inserts or updates a project, then invalidates the project list. */
export function useSaveProject(): UseMutationResult<VslProject, Error, SaveProjectInput> {
  const queryClient = useQueryClient();
  return useMutation<VslProject, Error, SaveProjectInput>({
    mutationKey: vslGeneratorKeys.save,
    mutationFn: saveProject,
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: vslGeneratorKeys.projects(variables.userId),
      });
    },
  });
}

/** Mutation that deletes a project by id. */
export function useDeleteProject(): UseMutationResult<void, Error, string> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: vslGeneratorKeys.remove,
    mutationFn: deleteProject,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: vslGeneratorKeys.root });
    },
  });
}

/** Mutation that generates (or refines) a VSL script for a project. */
export function useGenerateScript(): UseMutationResult<string, Error, GenerateScriptInput> {
  return useMutation<string, Error, GenerateScriptInput>({
    mutationKey: vslGeneratorKeys.generate,
    mutationFn: generateScript,
  });
}
