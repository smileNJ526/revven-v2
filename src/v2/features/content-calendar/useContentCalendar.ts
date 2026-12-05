/**
 * @file Content Calendar React Query hooks + the query-keys registry.
 * @layer feature:content-calendar (hooks)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Thin wrappers over the service in `./api`: queries for projects, brand-voice
 * options, saved calendars, connected accounts, and scheduled posts; mutations
 * for CRUD, AI generation, image generation, news-jacking, and scheduling.
 * Conditional queries use `skipToken` so they stay idle until inputs exist.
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
  cancelScheduledPost,
  connectAccount,
  createProject,
  deleteCalendar,
  deleteProject,
  disconnectAccount,
  editScheduledPost,
  fetchNewsArticles,
  generateCalendar,
  generateImage,
  getOrCreateSchedulingProfile,
  listBrandVoiceOptions,
  listCalendars,
  listConnectedAccounts,
  listProjects,
  listScheduledPosts,
  saveCalendar,
  schedulePost,
  updateCalendarData,
  updateProject,
  type GenerateCalendarParams,
  type GenerateCalendarResult,
} from "@/v2/features/content-calendar/api";
import type {
  BrandVoiceOption,
  BusinessProject,
  ConnectedAccount,
  GeneratedCalendar,
  NewsArticle,
  ProjectInput,
  SavedCalendar,
  SchedulePostInput,
  ScheduledPost,
} from "@/v2/features/content-calendar/types";

/** Namespaced query keys for the Content Calendar feature. */
export const contentCalendarKeys = {
  /** Root key for all content-calendar cache entries. */
  all: ["v2", "contentCalendar"] as const,
  /** A user's projects list. */
  projects: (userId: string) => ["v2", "contentCalendar", "projects", userId] as const,
  /** A user's brand-voice options. */
  brandVoices: (userId: string) => ["v2", "contentCalendar", "brandVoices", userId] as const,
  /** A user's saved calendars for a project. */
  calendars: (userId: string, projectId: string) =>
    ["v2", "contentCalendar", "calendars", userId, projectId] as const,
  /** A profile's connected accounts. */
  accounts: (profileId: string) => ["v2", "contentCalendar", "accounts", profileId] as const,
  /** A profile's scheduled posts within a range. */
  scheduledPosts: (profileId: string, startDate: string, endDate: string) =>
    ["v2", "contentCalendar", "scheduledPosts", profileId, startDate, endDate] as const,
};

/** Lists a user's content projects. Idle until `userId` is set. */
export function useProjects(userId: string | undefined): UseQueryResult<BusinessProject[]> {
  return useQuery({
    queryKey: contentCalendarKeys.projects(userId ?? "anon"),
    queryFn: userId === undefined ? skipToken : () => listProjects(userId),
  });
}

/** Lists a user's brand-voice / knowledge-base options. Idle until `userId` is set. */
export function useBrandVoiceOptions(userId: string | undefined): UseQueryResult<BrandVoiceOption[]> {
  return useQuery({
    queryKey: contentCalendarKeys.brandVoices(userId ?? "anon"),
    queryFn: userId === undefined ? skipToken : () => listBrandVoiceOptions(userId),
  });
}

/** Lists a user's saved calendars for a project. Idle until both ids are set. */
export function useCalendars(
  userId: string | undefined,
  projectId: string | undefined,
): UseQueryResult<SavedCalendar[]> {
  const enabled = userId !== undefined && projectId !== undefined;
  return useQuery({
    queryKey: contentCalendarKeys.calendars(userId ?? "anon", projectId ?? "none"),
    queryFn: enabled ? () => listCalendars(userId, projectId) : skipToken,
  });
}

/** Creates a project and refreshes the projects list. */
export function useCreateProject(
  userId: string | undefined,
): UseMutationResult<BusinessProject, unknown, ProjectInput> {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: ProjectInput) => createProject(userId ?? "", input),
    onSuccess: () => {
      if (userId !== undefined) {
        void client.invalidateQueries({ queryKey: contentCalendarKeys.projects(userId) });
      }
    },
  });
}

/** Updates a project and refreshes the projects list. */
export function useUpdateProject(
  userId: string | undefined,
): UseMutationResult<BusinessProject, unknown, { id: string; input: ProjectInput }> {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: ProjectInput }) => updateProject(id, input),
    onSuccess: () => {
      if (userId !== undefined) {
        void client.invalidateQueries({ queryKey: contentCalendarKeys.projects(userId) });
      }
    },
  });
}

/** Deletes a project and refreshes the projects list. */
export function useDeleteProject(
  userId: string | undefined,
): UseMutationResult<void, unknown, string> {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteProject(id),
    onSuccess: () => {
      if (userId !== undefined) {
        void client.invalidateQueries({ queryKey: contentCalendarKeys.projects(userId) });
      }
    },
  });
}

/** Creates (or fetches) the Late scheduling profile for the current user. */
export function useCreateSchedulingProfile(): UseMutationResult<string, unknown, string> {
  return useMutation({ mutationFn: (businessName: string) => getOrCreateSchedulingProfile(businessName) });
}

/** Generates a calendar (weekly or single) and refreshes the saved list. */
export function useGenerateCalendar(): UseMutationResult<
  GenerateCalendarResult,
  unknown,
  GenerateCalendarParams
> {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (params: GenerateCalendarParams) => generateCalendar(params),
    onSuccess: (_result, params) => {
      void client.invalidateQueries({
        queryKey: contentCalendarKeys.calendars(params.userId, params.project.id),
      });
    },
  });
}

/** Manually saves a generated calendar and refreshes the saved list. */
export function useSaveCalendar(
  userId: string | undefined,
): UseMutationResult<SavedCalendar, unknown, { project: BusinessProject; calendar: GeneratedCalendar }> {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ project, calendar }: { project: BusinessProject; calendar: GeneratedCalendar }) =>
      saveCalendar(userId ?? "", project, calendar),
    onSuccess: (_result, variables) => {
      if (userId !== undefined) {
        void client.invalidateQueries({
          queryKey: contentCalendarKeys.calendars(userId, variables.project.id),
        });
      }
    },
  });
}

/** Persists inline edits back to a saved calendar. */
export function useUpdateCalendarData(): UseMutationResult<
  void,
  unknown,
  { id: string; calendar: GeneratedCalendar }
> {
  return useMutation({
    mutationFn: ({ id, calendar }: { id: string; calendar: GeneratedCalendar }) =>
      updateCalendarData(id, calendar),
  });
}

/** Deletes a saved calendar and refreshes the saved list. */
export function useDeleteCalendar(
  userId: string | undefined,
  projectId: string | undefined,
): UseMutationResult<void, unknown, string> {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteCalendar(id),
    onSuccess: () => {
      if (userId !== undefined && projectId !== undefined) {
        void client.invalidateQueries({
          queryKey: contentCalendarKeys.calendars(userId, projectId),
        });
      }
    },
  });
}

/** Generates an image from a prompt. */
export function useGenerateImage(): UseMutationResult<string, unknown, string> {
  return useMutation({ mutationFn: (prompt: string) => generateImage(prompt) });
}

/** Fetches news articles for news-jacking. */
export function useFetchNews(): UseMutationResult<
  NewsArticle[],
  unknown,
  { query: string; fromDate?: string }
> {
  return useMutation({
    mutationFn: ({ query, fromDate }: { query: string; fromDate?: string }) =>
      fetchNewsArticles(query, fromDate),
  });
}

/** Lists a profile's connected accounts. Idle until `profileId` is set. */
export function useConnectedAccounts(
  profileId: string | undefined,
): UseQueryResult<ConnectedAccount[]> {
  return useQuery({
    queryKey: contentCalendarKeys.accounts(profileId ?? "none"),
    queryFn: profileId === undefined ? skipToken : () => listConnectedAccounts(profileId),
  });
}

/** Returns the OAuth URL to connect a platform account. */
export function useConnectAccount(): UseMutationResult<
  string,
  unknown,
  { platform: string; profileId: string; redirectUrl: string }
> {
  return useMutation({
    mutationFn: ({
      platform,
      profileId,
      redirectUrl,
    }: {
      platform: string;
      profileId: string;
      redirectUrl: string;
    }) => connectAccount(platform, profileId, redirectUrl),
  });
}

/** Disconnects an account and refreshes the accounts list. */
export function useDisconnectAccount(
  profileId: string | undefined,
): UseMutationResult<void, unknown, string> {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (accountId: string) => disconnectAccount(accountId, profileId ?? ""),
    onSuccess: () => {
      if (profileId !== undefined) {
        void client.invalidateQueries({ queryKey: contentCalendarKeys.accounts(profileId) });
      }
    },
  });
}

/** Schedules (or publishes) a post. */
export function useSchedulePost(): UseMutationResult<
  ScheduledPost,
  unknown,
  { profileId: string; input: SchedulePostInput }
> {
  return useMutation({
    mutationFn: ({ profileId, input }: { profileId: string; input: SchedulePostInput }) =>
      schedulePost(profileId, input),
  });
}

/** Lists a profile's scheduled posts within a range. Idle until inputs are set. */
export function useScheduledPosts(
  profileId: string | undefined,
  startDate: string | undefined,
  endDate: string | undefined,
): UseQueryResult<ScheduledPost[]> {
  const enabled = profileId !== undefined && startDate !== undefined && endDate !== undefined;
  return useQuery({
    queryKey: contentCalendarKeys.scheduledPosts(
      profileId ?? "none",
      startDate ?? "",
      endDate ?? "",
    ),
    queryFn: enabled ? () => listScheduledPosts(profileId, startDate, endDate) : skipToken,
  });
}

/** Edits a scheduled post. */
export function useEditScheduledPost(): UseMutationResult<
  void,
  unknown,
  { postId: string; updates: { caption?: string; scheduledTime?: string } }
> {
  return useMutation({
    mutationFn: ({
      postId,
      updates,
    }: {
      postId: string;
      updates: { caption?: string; scheduledTime?: string };
    }) => editScheduledPost(postId, updates),
  });
}

/** Cancels a scheduled post. */
export function useCancelScheduledPost(): UseMutationResult<void, unknown, string> {
  return useMutation({ mutationFn: (postId: string) => cancelScheduledPost(postId) });
}
