/**
 * @file Tests (content-calendar): the React Query hooks — queries stay idle
 *   until their inputs are set, mutations call the service, and list
 *   invalidation fires on success.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the sibling service (`./api`, via its alias).
 * React Query runs for real inside a test client.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  contentCalendarKeys,
  useBrandVoiceOptions,
  useCalendars,
  useCancelScheduledPost,
  useConnectAccount,
  useConnectedAccounts,
  useCreateProject,
  useCreateSchedulingProfile,
  useDeleteCalendar,
  useDeleteProject,
  useDisconnectAccount,
  useEditScheduledPost,
  useFetchNews,
  useGenerateCalendar,
  useGenerateImage,
  useProjects,
  useSaveCalendar,
  useSchedulePost,
  useScheduledPosts,
  useUpdateCalendarData,
  useUpdateProject,
} from "@/v2/features/content-calendar/useContentCalendar";
import type { BusinessProject, GeneratedCalendar } from "@/v2/features/content-calendar/types";
import { createTestQueryClient } from "@tests/v2/utils";

const api = vi.hoisted(() => ({
  listProjects: vi.fn(),
  createProject: vi.fn(),
  updateProject: vi.fn(),
  deleteProject: vi.fn(),
  listBrandVoiceOptions: vi.fn(),
  listCalendars: vi.fn(),
  saveCalendar: vi.fn(),
  updateCalendarData: vi.fn(),
  deleteCalendar: vi.fn(),
  getOrCreateSchedulingProfile: vi.fn(),
  generateCalendar: vi.fn(),
  generateImage: vi.fn(),
  fetchNewsArticles: vi.fn(),
  listConnectedAccounts: vi.fn(),
  connectAccount: vi.fn(),
  disconnectAccount: vi.fn(),
  schedulePost: vi.fn(),
  listScheduledPosts: vi.fn(),
  editScheduledPost: vi.fn(),
  cancelScheduledPost: vi.fn(),
}));
vi.mock("@/v2/features/content-calendar/api", () => api);

const project: BusinessProject = {
  id: "p1",
  projectName: "Launch",
  businessName: "Acme",
  industry: "SaaS",
  targetAudience: "founders",
  mainOffering: "analytics",
  uniqueValue: "clarity",
  brandVoice: "Professional",
  primaryGoal: "Leads",
  platform: "Instagram",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const calendar: GeneratedCalendar = {
  businessName: "Acme",
  weekRange: "Jan 1 - Jan 7, 2026",
  days: [],
  strategyNotes: { contentMix: "", keyThemes: "", conversionPath: "" },
};

function makeWrapper(): {
  wrapper: ({ children }: { children: ReactNode }) => ReactElement;
  client: ReturnType<typeof createTestQueryClient>;
} {
  const client = createTestQueryClient();
  function wrapper({ children }: { children: ReactNode }): ReactElement {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }
  return { wrapper, client };
}

describe("useContentCalendar hooks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("useProjects stays idle without a user id", () => {
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useProjects(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe("idle");
    expect(api.listProjects).not.toHaveBeenCalled();
  });

  it("useProjects lists for a user", async () => {
    api.listProjects.mockResolvedValue([project]);
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useProjects("u1"), { wrapper });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(api.listProjects).toHaveBeenCalledWith("u1");
  });

  it("useBrandVoiceOptions stays idle without a user id", () => {
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useBrandVoiceOptions(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe("idle");
  });

  it("useCalendars stays idle until both ids are set", () => {
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useCalendars("u1", undefined), { wrapper });
    expect(result.current.fetchStatus).toBe("idle");
    expect(api.listCalendars).not.toHaveBeenCalled();
  });

  it("useCalendars lists when both ids are set", async () => {
    api.listCalendars.mockResolvedValue([]);
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useCalendars("u1", "p1"), { wrapper });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(api.listCalendars).toHaveBeenCalledWith("u1", "p1");
  });

  it("useCreateProject invalidates the projects list", async () => {
    api.createProject.mockResolvedValue(project);
    const { wrapper, client } = makeWrapper();
    const spy = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(() => useCreateProject("u1"), { wrapper });
    result.current.mutate({
      projectName: "x",
      businessName: "y",
      industry: "",
      targetAudience: "",
      mainOffering: "",
      uniqueValue: "",
      brandVoice: "",
      primaryGoal: "",
      platform: "",
      knowledgeBase: "",
      brandVoiceId: "",
      lateEnabled: false,
      lateProfileId: "",
      autoScheduleEnabled: false,
      useQueue: false,
    });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(spy).toHaveBeenCalledWith({ queryKey: contentCalendarKeys.projects("u1") });
  });

  it("useUpdateProject calls the service", async () => {
    api.updateProject.mockResolvedValue(project);
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useUpdateProject("u1"), { wrapper });
    result.current.mutate({
      id: "p1",
      input: {
        projectName: "x",
        businessName: "y",
        industry: "",
        targetAudience: "",
        mainOffering: "",
        uniqueValue: "",
        brandVoice: "",
        primaryGoal: "",
        platform: "",
        knowledgeBase: "",
        brandVoiceId: "",
        lateEnabled: false,
        lateProfileId: "",
        autoScheduleEnabled: false,
        useQueue: false,
      },
    });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(api.updateProject).toHaveBeenCalledWith("p1", expect.objectContaining({ projectName: "x" }));
  });

  it("useDeleteProject invalidates the projects list", async () => {
    api.deleteProject.mockResolvedValue(undefined);
    const { wrapper, client } = makeWrapper();
    const spy = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(() => useDeleteProject("u1"), { wrapper });
    result.current.mutate("p1");
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(spy).toHaveBeenCalledWith({ queryKey: contentCalendarKeys.projects("u1") });
  });

  it("useCreateSchedulingProfile returns the profile id", async () => {
    api.getOrCreateSchedulingProfile.mockResolvedValue("pr1");
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useCreateSchedulingProfile(), { wrapper });
    result.current.mutate("Acme");
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toBe("pr1");
  });

  it("useGenerateCalendar invalidates the saved calendars list", async () => {
    api.generateCalendar.mockResolvedValue({ calendar, saved: null });
    const { wrapper, client } = makeWrapper();
    const spy = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(() => useGenerateCalendar(), { wrapper });
    result.current.mutate({
      userId: "u1",
      mode: "week",
      project,
      selectedArticles: [],
      weeklyFocus: "",
      contentAngle: "Monday",
    });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(spy).toHaveBeenCalledWith({ queryKey: contentCalendarKeys.calendars("u1", "p1") });
  });

  it("useSaveCalendar invalidates the saved calendars list", async () => {
    api.saveCalendar.mockResolvedValue({ id: "c1", projectId: "p1", projectName: "Launch", businessName: "Acme", weekRange: "r", calendar, createdAt: "t" });
    const { wrapper, client } = makeWrapper();
    const spy = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(() => useSaveCalendar("u1"), { wrapper });
    result.current.mutate({ project, calendar });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(spy).toHaveBeenCalledWith({ queryKey: contentCalendarKeys.calendars("u1", "p1") });
  });

  it("useUpdateCalendarData calls the service", async () => {
    api.updateCalendarData.mockResolvedValue(undefined);
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useUpdateCalendarData(), { wrapper });
    result.current.mutate({ id: "c1", calendar });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(api.updateCalendarData).toHaveBeenCalledWith("c1", calendar);
  });

  it("useDeleteCalendar invalidates the saved calendars list", async () => {
    api.deleteCalendar.mockResolvedValue(undefined);
    const { wrapper, client } = makeWrapper();
    const spy = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(() => useDeleteCalendar("u1", "p1"), { wrapper });
    result.current.mutate("c1");
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(spy).toHaveBeenCalledWith({ queryKey: contentCalendarKeys.calendars("u1", "p1") });
  });

  it("useGenerateImage returns the url", async () => {
    api.generateImage.mockResolvedValue("https://img/1.png");
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useGenerateImage(), { wrapper });
    result.current.mutate("a cat");
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toBe("https://img/1.png");
  });

  it("useFetchNews returns articles", async () => {
    api.fetchNewsArticles.mockResolvedValue([]);
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useFetchNews(), { wrapper });
    result.current.mutate({ query: "ai" });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(api.fetchNewsArticles).toHaveBeenCalledWith("ai", undefined);
  });

  it("useConnectedAccounts stays idle without a profile id", () => {
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useConnectedAccounts(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe("idle");
  });

  it("useConnectAccount returns the connect url", async () => {
    api.connectAccount.mockResolvedValue("https://late/connect");
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useConnectAccount(), { wrapper });
    result.current.mutate({ platform: "instagram", profileId: "pr1", redirectUrl: "https://app" });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toBe("https://late/connect");
  });

  it("useDisconnectAccount invalidates the accounts list", async () => {
    api.disconnectAccount.mockResolvedValue(undefined);
    const { wrapper, client } = makeWrapper();
    const spy = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(() => useDisconnectAccount("pr1"), { wrapper });
    result.current.mutate("a1");
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(spy).toHaveBeenCalledWith({ queryKey: contentCalendarKeys.accounts("pr1") });
  });

  it("useSchedulePost calls the service", async () => {
    api.schedulePost.mockResolvedValue({ id: "post1", content: "hi", scheduledFor: "t", status: "scheduled", platforms: [] });
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useSchedulePost(), { wrapper });
    result.current.mutate({
      profileId: "pr1",
      input: { caption: "hi", scheduledTime: "t", timezone: "UTC", platforms: [] },
    });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(api.schedulePost).toHaveBeenCalled();
  });

  it("useScheduledPosts stays idle until all inputs are set", () => {
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useScheduledPosts("pr1", "start", undefined), { wrapper });
    expect(result.current.fetchStatus).toBe("idle");
  });

  it("useScheduledPosts lists when inputs are set", async () => {
    api.listScheduledPosts.mockResolvedValue([]);
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useScheduledPosts("pr1", "start", "end"), { wrapper });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(api.listScheduledPosts).toHaveBeenCalledWith("pr1", "start", "end");
  });

  it("useEditScheduledPost calls the service", async () => {
    api.editScheduledPost.mockResolvedValue(undefined);
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useEditScheduledPost(), { wrapper });
    result.current.mutate({ postId: "post1", updates: { caption: "new" } });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(api.editScheduledPost).toHaveBeenCalledWith("post1", { caption: "new" });
  });

  it("useCancelScheduledPost calls the service", async () => {
    api.cancelScheduledPost.mockResolvedValue(undefined);
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useCancelScheduledPost(), { wrapper });
    result.current.mutate("post1");
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(api.cancelScheduledPost).toHaveBeenCalledWith("post1");
  });
});
