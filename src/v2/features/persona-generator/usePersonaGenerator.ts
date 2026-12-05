/**
 * @file Persona Generator React Query bindings + query-key registry.
 * @layer feature:persona-generator (hooks)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Saved projects are cached (a query); generate/save/delete are user-triggered
 * side effects (mutations). Keys stay under the shared ["v2", ...] namespace so
 * v1 invalidations never collide with v2 cache entries.
 */
import {
  skipToken,
  useMutation,
  useQuery,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import {
  deletePersonaProject,
  fetchPersonaProjects,
  generatePersona,
  savePersonaProject,
  type PersonaInput,
  type PersonaProject,
  type PersonaResult,
} from "./api";

/** Namespaced React Query keys for the persona-generator feature. */
export const personaGeneratorKeys = {
  /** Root key for every persona-generator entry. */
  root: ["v2", "personaGenerator"] as const,
  /** Query key for the signed-in user's saved projects. */
  projects: (userId: string) => ["v2", "personaGenerator", "projects", userId] as const,
  /** Mutation key for a single generate run. */
  generate: ["v2", "personaGenerator", "generate"] as const,
  /** Mutation key for saving a completed project. */
  save: ["v2", "personaGenerator", "save"] as const,
  /** Mutation key for deleting a project. */
  delete: ["v2", "personaGenerator", "delete"] as const,
};

/** Arguments for a single {@link useGeneratePersona} run. */
export interface GeneratePersonaArgs {
  /** The brief driving generation. */
  readonly input: PersonaInput;
  /** Which persona (1-based) to generate. */
  readonly personaNumber: number;
  /** Markdown of already-generated personas, to vary the output. */
  readonly previousPersonas?: string;
}

/** Arguments for a {@link useSavePersonaProject} run. */
export interface SavePersonaProjectArgs {
  /** The Supabase auth user id owning the project. */
  readonly userId: string;
  /** The brief the personas were generated from. */
  readonly input: PersonaInput;
  /** The combined markdown of all generated personas. */
  readonly generatedContent: string;
}

/**
 * The signed-in user's saved persona projects.
 *
 * @param userId - Pass `user?.id`; while `undefined`, the query stays idle
 * (`skipToken`) instead of firing with a fake id.
 */
export function usePersonaProjects(
  userId: string | undefined,
): UseQueryResult<PersonaProject[]> {
  return useQuery({
    queryKey: personaGeneratorKeys.projects(userId ?? "anonymous"),
    queryFn: userId ? () => fetchPersonaProjects(userId) : skipToken,
    staleTime: 30_000,
  });
}

/** Mutation that generates a single persona from a brief. */
export function useGeneratePersona(): UseMutationResult<
  PersonaResult,
  Error,
  GeneratePersonaArgs
> {
  return useMutation<PersonaResult, Error, GeneratePersonaArgs>({
    mutationKey: personaGeneratorKeys.generate,
    mutationFn: ({ input, personaNumber, previousPersonas }) =>
      generatePersona(input, personaNumber, previousPersonas),
  });
}

/** Mutation that persists a completed persona project. */
export function useSavePersonaProject(): UseMutationResult<
  void,
  Error,
  SavePersonaProjectArgs
> {
  return useMutation({
    mutationKey: personaGeneratorKeys.save,
    mutationFn: ({ userId, input, generatedContent }: SavePersonaProjectArgs) =>
      savePersonaProject(userId, input, generatedContent),
  });
}

/** Mutation that deletes a persona project by id. */
export function useDeletePersonaProject(): UseMutationResult<void, Error, string> {
  return useMutation({
    mutationKey: personaGeneratorKeys.delete,
    mutationFn: deletePersonaProject,
  });
}
