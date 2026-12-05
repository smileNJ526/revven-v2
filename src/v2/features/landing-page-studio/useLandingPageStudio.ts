/**
 * @file Landing Page Studio React Query bindings.
 * @layer feature:landing-page-studio (hooks)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Reads (project list, one project, submissions) are queries; writes
 * (save draft, delete, publish, unpublish) and side effects (logo upload, AI
 * copy generation, lead-magnet resend) are mutations. Mutations that change a
 * list invalidate the matching query so the UI stays fresh. Keys stay under the
 * shared ["v2", ...] namespace.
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
  deleteProject,
  generateCopy,
  getProject,
  listProjects,
  listSubmissions,
  publishProject,
  resendLeadMagnet,
  saveDraft,
  unpublishProject,
  updateProject,
  uploadLogo,
  type FormSubmission,
  type GenerateCopyInput,
  type GeneratedCopy,
  type LandingPageProject,
  type LandingPageProjectInput,
  type PublishResult,
  type ResendLeadMagnetInput,
} from "./api";

/** Namespaced React Query keys for the landing-page-studio feature. */
export const landingPageStudioKeys = {
  /** Root key for every landing-page-studio entry. */
  root: ["v2", "landingPageStudio"] as const,
  /** Query key for the project list. */
  projects: ["v2", "landingPageStudio", "projects"] as const,
  /** Query key for the leads (form submissions) list. */
  submissions: ["v2", "landingPageStudio", "submissions"] as const,
  /** Query key for a single project by id. */
  project: (id: string) => ["v2", "landingPageStudio", "project", id] as const,
};

/** Query for the current user's landing-page projects, newest first. */
export function useProjects(): UseQueryResult<readonly LandingPageProject[]> {
  return useQuery<readonly LandingPageProject[]>({
    queryKey: landingPageStudioKeys.projects,
    queryFn: listProjects,
  });
}

/** Query for a single project by id; idle until an id is provided. */
export function useProject(id: string | null): UseQueryResult<LandingPageProject> {
  return useQuery<LandingPageProject>({
    queryKey: landingPageStudioKeys.project(id ?? "none"),
    queryFn: id === null ? skipToken : () => getProject(id),
  });
}

/** Query for leads captured across the user's published pages, newest first. */
export function useSubmissions(): UseQueryResult<readonly FormSubmission[]> {
  return useQuery<readonly FormSubmission[]>({
    queryKey: landingPageStudioKeys.submissions,
    queryFn: listSubmissions,
  });
}

/** Mutation that saves a draft (create or update), then refreshes the list. */
export function useSaveDraft(): UseMutationResult<
  LandingPageProject,
  Error,
  { id: string | null; input: LandingPageProjectInput }
> {
  const queryClient = useQueryClient();
  return useMutation<
    LandingPageProject,
    Error,
    { id: string | null; input: LandingPageProjectInput }
  >({
    mutationKey: ["v2", "landingPageStudio", "saveDraft"],
    mutationFn: ({ id, input }) => saveDraft(id, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: landingPageStudioKeys.projects });
    },
  });
}

/** Mutation that creates a project, then refreshes the project list. */
export function useCreateProject(): UseMutationResult<
  LandingPageProject,
  Error,
  LandingPageProjectInput
> {
  const queryClient = useQueryClient();
  return useMutation<LandingPageProject, Error, LandingPageProjectInput>({
    mutationKey: ["v2", "landingPageStudio", "createProject"],
    mutationFn: createProject,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: landingPageStudioKeys.projects });
    },
  });
}

/** Mutation that updates a project by id, then refreshes the project list. */
export function useUpdateProject(): UseMutationResult<
  LandingPageProject,
  Error,
  { id: string; input: LandingPageProjectInput }
> {
  const queryClient = useQueryClient();
  return useMutation<LandingPageProject, Error, { id: string; input: LandingPageProjectInput }>({
    mutationKey: ["v2", "landingPageStudio", "updateProject"],
    mutationFn: ({ id, input }) => updateProject(id, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: landingPageStudioKeys.projects });
    },
  });
}

/** Mutation that deletes a project by id, then refreshes the project list. */
export function useDeleteProject(): UseMutationResult<void, Error, string> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["v2", "landingPageStudio", "deleteProject"],
    mutationFn: deleteProject,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: landingPageStudioKeys.projects });
    },
  });
}

/** Mutation that uploads a logo file and returns its public URL. */
export function useUploadLogo(): UseMutationResult<string, Error, File> {
  return useMutation<string, Error, File>({
    mutationKey: ["v2", "landingPageStudio", "uploadLogo"],
    mutationFn: uploadLogo,
  });
}

/** Mutation that generates (or regenerates) landing-page copy with AI. */
export function useGenerateCopy(): UseMutationResult<GeneratedCopy, Error, GenerateCopyInput> {
  return useMutation<GeneratedCopy, Error, GenerateCopyInput>({
    mutationKey: ["v2", "landingPageStudio", "generateCopy"],
    mutationFn: generateCopy,
  });
}

/** Mutation that publishes a project, then refreshes the project list. */
export function usePublishProject(): UseMutationResult<PublishResult, Error, string> {
  const queryClient = useQueryClient();
  return useMutation<PublishResult, Error, string>({
    mutationKey: ["v2", "landingPageStudio", "publishProject"],
    mutationFn: publishProject,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: landingPageStudioKeys.projects });
    },
  });
}

/** Mutation that reverts a project to draft, then refreshes the project list. */
export function useUnpublishProject(): UseMutationResult<void, Error, string> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["v2", "landingPageStudio", "unpublishProject"],
    mutationFn: unpublishProject,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: landingPageStudioKeys.projects });
    },
  });
}

/** Mutation that re-sends a lead magnet email, then refreshes the leads list. */
export function useResendLeadMagnet(): UseMutationResult<void, Error, ResendLeadMagnetInput> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["v2", "landingPageStudio", "resendLeadMagnet"],
    mutationFn: resendLeadMagnet,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: landingPageStudioKeys.submissions });
    },
  });
}
