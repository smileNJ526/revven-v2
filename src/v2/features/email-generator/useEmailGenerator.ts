/**
 * @file Email Generator React Query bindings.
 * @layer feature:email-generator (hooks)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Reads (projects, brand voices) are queries; writes (create/update/delete) and
 * the two generation side effects (generate emails, refine email) are mutations.
 * Mutations that change the project list invalidate the projects query so the UI
 * stays fresh. Keys stay under the shared ["v2", ...] namespace.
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
  generateEmails,
  listBrandVoices,
  listProjects,
  refineEmail,
  updateProject,
  type BrandVoiceOption,
  type EmailProject,
  type EmailProjectInput,
  type GeneratedEmail,
  type GenerateEmailInput,
  type RefineEmailInput,
} from "./api";

/** Namespaced React Query keys for the email-generator feature. */
export const emailGeneratorKeys = {
  /** Root key for every email-generator entry. */
  root: ["v2", "emailGenerator"] as const,
  /** Query key for the project list. */
  projects: ["v2", "emailGenerator", "projects"] as const,
  /** Query key for the brand-voice list. */
  brandVoices: ["v2", "emailGenerator", "brandVoices"] as const,
};

/** Query for the current user's email projects. */
export function useProjects(): UseQueryResult<readonly EmailProject[]> {
  return useQuery<readonly EmailProject[]>({
    queryKey: emailGeneratorKeys.projects,
    queryFn: listProjects,
  });
}

/** Query for the current user's completed brand voices (id + name). */
export function useBrandVoices(): UseQueryResult<readonly BrandVoiceOption[]> {
  return useQuery<readonly BrandVoiceOption[]>({
    queryKey: emailGeneratorKeys.brandVoices,
    queryFn: listBrandVoices,
  });
}

/** Mutation that creates a project, then refreshes the project list. */
export function useCreateProject(): UseMutationResult<EmailProject, Error, EmailProjectInput> {
  const queryClient = useQueryClient();
  return useMutation<EmailProject, Error, EmailProjectInput>({
    mutationKey: ["v2", "emailGenerator", "createProject"],
    mutationFn: createProject,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: emailGeneratorKeys.projects });
    },
  });
}

/** Mutation that updates a project by id, then refreshes the project list. */
export function useUpdateProject(): UseMutationResult<
  EmailProject,
  Error,
  { id: string; input: EmailProjectInput }
> {
  const queryClient = useQueryClient();
  return useMutation<EmailProject, Error, { id: string; input: EmailProjectInput }>({
    mutationKey: ["v2", "emailGenerator", "updateProject"],
    mutationFn: ({ id, input }) => updateProject(id, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: emailGeneratorKeys.projects });
    },
  });
}

/** Mutation that deletes a project by id, then refreshes the project list. */
export function useDeleteProject(): UseMutationResult<void, Error, string> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["v2", "emailGenerator", "deleteProject"],
    mutationFn: deleteProject,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: emailGeneratorKeys.projects });
    },
  });
}

/** Mutation that generates a set of emails for a project. */
export function useGenerateEmails(): UseMutationResult<
  readonly GeneratedEmail[],
  Error,
  GenerateEmailInput
> {
  return useMutation<readonly GeneratedEmail[], Error, GenerateEmailInput>({
    mutationKey: ["v2", "emailGenerator", "generate"],
    mutationFn: generateEmails,
  });
}

/** Mutation that refines a single generated email. */
export function useRefineEmail(): UseMutationResult<GeneratedEmail, Error, RefineEmailInput> {
  return useMutation<GeneratedEmail, Error, RefineEmailInput>({
    mutationKey: ["v2", "emailGenerator", "refine"],
    mutationFn: refineEmail,
  });
}
