/**
 * @file Tests (content-calendar): the page — loading / error / empty states,
 *   the populated layout, tab switching, and the orchestration handlers
 *   (generate, news, delete, connect/disconnect, schedule, edit/cancel).
 *   Mocks the hook layer (one below the page) plus auth and the queue helper.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, @tests/*, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ContentCalendarPage } from "@/v2/pages/ContentCalendarPage";
import type {
  BusinessProject,
  GeneratedCalendar,
  SavedCalendar,
  SchedulePostInput,
} from "@/v2/features/content-calendar/types";
import { makeAuthState, renderWithProviders } from "@tests/v2/utils";

const auth = vi.hoisted(() => ({ useAuth: vi.fn() }));
vi.mock("@/shared/auth", () => auth);

vi.mock("@/v2/features/content-calendar/api", () => ({
  getNextQueueSlot: () => "2026-03-02T10:00:00.000Z",
}));

const notify = vi.hoisted(() => ({
  success: vi.fn(),
  info: vi.fn(),
  warning: vi.fn(),
  danger: vi.fn(),
}));
vi.mock("@/v2/components/notifications/notify", () => ({ notify }));

interface QueryStub {
  data: unknown;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  refetch: ReturnType<typeof vi.fn>;
}
interface MutationStub {
  mutate: ReturnType<typeof vi.fn>;
  mutateAsync: ReturnType<typeof vi.fn>;
  isPending: boolean;
}

const m = vi.hoisted(() => {
  const make = (): {
    mutate: ReturnType<typeof vi.fn>;
    mutateAsync: ReturnType<typeof vi.fn>;
    isPending: boolean;
  } => ({ mutate: vi.fn(), mutateAsync: vi.fn(() => Promise.resolve()), isPending: false });
  return {
    createProject: make(),
    updateProject: make(),
    deleteProject: make(),
    createProfile: make(),
    generateCalendar: make(),
    saveCalendar: make(),
    updateCalendarData: make(),
    deleteCalendar: make(),
    generateImage: make(),
    fetchNews: make(),
    connectAccount: make(),
    disconnectAccount: make(),
    schedulePost: make(),
    editScheduledPost: make(),
    cancelScheduledPost: make(),
  };
});

const state = vi.hoisted(() => ({
  projects: {
    data: [] as unknown,
    isLoading: false,
    isError: false,
    error: null as unknown,
    refetch: vi.fn(),
  } as QueryStub,
  calendars: { data: [] as unknown, isLoading: false, isError: false, error: null, refetch: vi.fn() } as QueryStub,
  accounts: { data: [] as unknown, isLoading: false, isError: false, error: null, refetch: vi.fn() } as QueryStub,
  scheduled: { data: [] as unknown, isLoading: false, isError: false, error: null, refetch: vi.fn() } as QueryStub,
}));

vi.mock("@/v2/features/content-calendar/useContentCalendar", () => ({
  useProjects: () => state.projects,
  useBrandVoiceOptions: () => ({ data: [] }),
  useCalendars: () => state.calendars,
  useConnectedAccounts: () => state.accounts,
  useScheduledPosts: () => state.scheduled,
  useCreateProject: () => m.createProject as MutationStub,
  useUpdateProject: () => m.updateProject as MutationStub,
  useDeleteProject: () => m.deleteProject as MutationStub,
  useCreateSchedulingProfile: () => m.createProfile as MutationStub,
  useGenerateCalendar: () => m.generateCalendar as MutationStub,
  useSaveCalendar: () => m.saveCalendar as MutationStub,
  useUpdateCalendarData: () => m.updateCalendarData as MutationStub,
  useDeleteCalendar: () => m.deleteCalendar as MutationStub,
  useGenerateImage: () => m.generateImage as MutationStub,
  useFetchNews: () => m.fetchNews as MutationStub,
  useConnectAccount: () => m.connectAccount as MutationStub,
  useDisconnectAccount: () => m.disconnectAccount as MutationStub,
  useSchedulePost: () => m.schedulePost as MutationStub,
  useEditScheduledPost: () => m.editScheduledPost as MutationStub,
  useCancelScheduledPost: () => m.cancelScheduledPost as MutationStub,
}));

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
  lateProfileId: "pr1",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const calendar: GeneratedCalendar = {
  businessName: "Acme",
  weekRange: "Jan 1 - Jan 7, 2026",
  days: [
    {
      day: "Monday",
      angle: "Motivation Monday",
      visualConcept: "a desk",
      caption: "Start strong",
      engagementAngle: "ask",
      bestPostTime: "9:00 AM",
      hashtags: ["#growth"],
    },
  ],
  strategyNotes: { contentMix: "80/20", keyThemes: "growth", conversionPath: "DM" },
};

const savedCalendar: SavedCalendar = {
  id: "c1",
  projectId: "p1",
  projectName: "Launch",
  businessName: "Acme",
  weekRange: "Jan 1 - Jan 7, 2026",
  calendar,
  createdAt: "2026-01-01T00:00:00.000Z",
};

function resetQuery(): QueryStub {
  return { data: [], isLoading: false, isError: false, error: null, refetch: vi.fn() };
}

describe("ContentCalendarPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.useAuth.mockReturnValue(makeAuthState());
    state.projects = resetQuery();
    state.calendars = resetQuery();
    state.accounts = resetQuery();
    state.scheduled = resetQuery();
  });

  it("shows the header", () => {
    renderWithProviders(<ContentCalendarPage />);
    expect(screen.getByRole("heading", { name: "Content Calendar" })).toBeInTheDocument();
  });

  it("shows a loading state", () => {
    state.projects = { ...resetQuery(), isLoading: true };
    renderWithProviders(<ContentCalendarPage />);
    expect(screen.getByText(/Loading your projects/i)).toBeInTheDocument();
  });

  it("shows an error state with a retry button", () => {
    state.projects = { ...resetQuery(), isError: true, error: new Error("boom") };
    renderWithProviders(<ContentCalendarPage />);
    expect(screen.getByText("boom")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Retry/i }));
    expect(state.projects.refetch).toHaveBeenCalled();
  });

  it("shows the empty state and opens the project modal", () => {
    renderWithProviders(<ContentCalendarPage />);
    expect(screen.getByText(/Create your first project/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /New project/i }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("renders the populated layout and switches tabs", () => {
    state.projects = { ...resetQuery(), data: [project] };
    renderWithProviders(<ContentCalendarPage />);
    expect(screen.getByText("Generate content")).toBeInTheDocument();
    expect(screen.getByText(/No calendar yet/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Scheduled posts" }));
    expect(screen.getByText(/No scheduled posts/i)).toBeInTheDocument();
  });

  it("switches generation mode to single post", () => {
    state.projects = { ...resetQuery(), data: [project] };
    renderWithProviders(<ContentCalendarPage />);
    fireEvent.click(screen.getByRole("button", { name: "Single post" }));
    expect(screen.getByLabelText(/Content angle/i)).toBeInTheDocument();
  });

  it("generates a weekly calendar", async () => {
    state.projects = { ...resetQuery(), data: [project] };
    m.generateCalendar.mutateAsync.mockResolvedValue({ calendar, saved: savedCalendar });
    renderWithProviders(<ContentCalendarPage />);
    fireEvent.click(screen.getByRole("button", { name: /Generate weekly calendar/i }));
    await waitFor(() => {
      expect(m.generateCalendar.mutateAsync).toHaveBeenCalled();
    });
    expect(notify.success).toHaveBeenCalledWith("Calendar generated");
  });

  it("warns when a generated calendar is not saved", async () => {
    state.projects = { ...resetQuery(), data: [project] };
    m.generateCalendar.mutateAsync.mockResolvedValue({ calendar, saved: null });
    renderWithProviders(<ContentCalendarPage />);
    fireEvent.click(screen.getByRole("button", { name: /Generate weekly calendar/i }));
    await waitFor(() => {
      expect(notify.warning).toHaveBeenCalled();
    });
  });

  it("fetches news and reports an empty result", async () => {
    state.projects = { ...resetQuery(), data: [project] };
    m.fetchNews.mutateAsync.mockResolvedValue([]);
    renderWithProviders(<ContentCalendarPage />);
    fireEvent.change(screen.getByPlaceholderText(/Search industry news/i), {
      target: { value: "ai" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Find news/i }));
    await waitFor(() => {
      expect(m.fetchNews.mutateAsync).toHaveBeenCalledWith({ query: "ai" });
    });
    expect(notify.info).toHaveBeenCalled();
  });

  it("deletes the active project", async () => {
    state.projects = { ...resetQuery(), data: [project] };
    m.deleteProject.mutateAsync.mockResolvedValue(undefined);
    renderWithProviders(<ContentCalendarPage />);
    fireEvent.click(screen.getByLabelText("Delete project"));
    await waitFor(() => {
      expect(m.deleteProject.mutateAsync).toHaveBeenCalledWith("p1");
    });
  });

  it("loads the most recent saved calendar and renders it", () => {
    state.projects = { ...resetQuery(), data: [project] };
    state.calendars = { ...resetQuery(), data: [savedCalendar] };
    renderWithProviders(<ContentCalendarPage />);
    expect(screen.getByText("Motivation Monday")).toBeInTheDocument();
  });

  it("connects a social account", async () => {
    state.projects = { ...resetQuery(), data: [project] };
    m.connectAccount.mutateAsync.mockResolvedValue("https://late/connect");
    const openSpy = vi.spyOn(window, "open").mockReturnValue(null);
    renderWithProviders(<ContentCalendarPage />);
    fireEvent.click(screen.getByRole("button", { name: "instagram" }));
    await waitFor(() => {
      expect(m.connectAccount.mutateAsync).toHaveBeenCalled();
    });
    expect(openSpy).toHaveBeenCalled();
    openSpy.mockRestore();
  });

  it("disconnects a connected account", async () => {
    state.projects = { ...resetQuery(), data: [project] };
    state.accounts = {
      ...resetQuery(),
      data: [{ platform: "instagram", accountId: "a1", username: "acme", isActive: true }],
    };
    m.disconnectAccount.mutateAsync.mockResolvedValue(undefined);
    renderWithProviders(<ContentCalendarPage />);
    fireEvent.click(screen.getByLabelText("Disconnect instagram"));
    await waitFor(() => {
      expect(m.disconnectAccount.mutateAsync).toHaveBeenCalledWith("a1");
    });
  });

  it("cancels a scheduled post from the scheduled tab", async () => {
    state.projects = { ...resetQuery(), data: [project] };
    state.scheduled = {
      ...resetQuery(),
      data: [
        {
          id: "post1",
          content: "hi",
          scheduledFor: "2026-03-02T10:00:00.000Z",
          status: "scheduled",
          platforms: [],
        },
      ],
    };
    m.cancelScheduledPost.mutateAsync.mockResolvedValue(undefined);
    renderWithProviders(<ContentCalendarPage />);
    fireEvent.click(screen.getByRole("button", { name: "Scheduled posts" }));
    fireEvent.click(screen.getByLabelText("Cancel post"));
    await waitFor(() => {
      expect(m.cancelScheduledPost.mutateAsync).toHaveBeenCalledWith("post1");
    });
  });

  it("opens the scheduling modal for a day when scheduling is enabled", () => {
    state.projects = { ...resetQuery(), data: [project] };
    state.calendars = { ...resetQuery(), data: [savedCalendar] };
    state.accounts = {
      ...resetQuery(),
      data: [{ platform: "instagram", accountId: "a1", username: "acme", isActive: true }],
    };
    renderWithProviders(<ContentCalendarPage />);
    fireEvent.click(screen.getByRole("button", { name: /^Schedule$/i }));
    expect(screen.getByRole("dialog", { name: "Schedule post" })).toBeInTheDocument();
  });

  it("creates a project from the new-project modal", async () => {
    m.createProject.mutateAsync.mockResolvedValue({ ...project, id: "p2" });
    renderWithProviders(<ContentCalendarPage />);
    fireEvent.click(screen.getByRole("button", { name: /New project/i }));
    fireEvent.change(screen.getByLabelText(/Project name/i), { target: { value: "Launch" } });
    fireEvent.change(screen.getByLabelText(/Business name/i), { target: { value: "Acme" } });
    fireEvent.change(screen.getByLabelText(/Industry/i), { target: { value: "SaaS" } });
    fireEvent.change(screen.getByLabelText(/Target audience/i), { target: { value: "founders" } });
    fireEvent.change(screen.getByLabelText(/Main offering/i), { target: { value: "analytics" } });
    fireEvent.change(screen.getByLabelText(/Unique value/i), { target: { value: "clarity" } });
    fireEvent.click(screen.getByRole("button", { name: /Create project/i }));
    await waitFor(() => {
      expect(m.createProject.mutateAsync).toHaveBeenCalled();
    });
    expect(notify.success).toHaveBeenCalledWith("Project saved");
  });

  it("generates an image for a calendar day", async () => {
    state.projects = { ...resetQuery(), data: [project] };
    state.calendars = { ...resetQuery(), data: [savedCalendar] };
    m.generateImage.mutateAsync.mockResolvedValue("https://img/1.png");
    renderWithProviders(<ContentCalendarPage />);
    fireEvent.click(screen.getByRole("button", { name: /Create visual/i }));
    await waitFor(() => {
      expect(m.generateImage.mutateAsync).toHaveBeenCalledWith("a desk");
    });
    expect(m.updateCalendarData.mutate).toHaveBeenCalled();
  });

  it("schedules a post through the modal", async () => {
    state.projects = { ...resetQuery(), data: [project] };
    state.calendars = { ...resetQuery(), data: [savedCalendar] };
    state.accounts = {
      ...resetQuery(),
      data: [{ platform: "instagram", accountId: "a1", username: "acme", isActive: true }],
    };
    m.schedulePost.mutateAsync.mockResolvedValue({
      id: "post1",
      content: "Start strong",
      scheduledFor: "2026-03-02T10:00:00.000Z",
      status: "scheduled",
      platforms: [{ platform: "instagram", accountId: "a1" }],
    });
    renderWithProviders(<ContentCalendarPage />);
    fireEvent.click(screen.getByRole("button", { name: /^Schedule$/i }));
    const dialog = within(screen.getByRole("dialog", { name: "Schedule post" }));
    fireEvent.click(dialog.getByRole("button", { name: /instagram/i }));
    fireEvent.click(dialog.getByRole("button", { name: /^Schedule$/i }));
    await waitFor(() => {
      expect(m.schedulePost.mutateAsync).toHaveBeenCalled();
    });
    // The scheduled post id is persisted onto the day so it shows as scheduled.
    await waitFor(() => {
      expect(m.updateCalendarData.mutate).toHaveBeenCalled();
    });
    const [firstCall] = m.updateCalendarData.mutate.mock.calls;
    const payload = firstCall?.[0] as { calendar: GeneratedCalendar } | undefined;
    expect(payload?.calendar.days.some((d) => d.scheduledPostId === "post1")).toBe(true);
  });

  it("defaults scheduling to the next queue slot when the project uses the queue", async () => {
    const queueProject = { ...project, useQueue: true };
    state.projects = { ...resetQuery(), data: [queueProject] };
    state.calendars = { ...resetQuery(), data: [savedCalendar] };
    state.accounts = {
      ...resetQuery(),
      data: [{ platform: "instagram", accountId: "a1", username: "acme", isActive: true }],
    };
    m.schedulePost.mutateAsync.mockResolvedValue({
      id: "post1",
      content: "Start strong",
      scheduledFor: "2026-03-02T10:00:00.000Z",
      status: "scheduled",
      platforms: [{ platform: "instagram", accountId: "a1" }],
    });
    renderWithProviders(<ContentCalendarPage />);
    fireEvent.click(screen.getByRole("button", { name: /^Schedule$/i }));
    const dialog = within(screen.getByRole("dialog", { name: "Schedule post" }));
    // Queue mode: a queue notice is shown and no custom-time override is applied.
    expect(dialog.getByText(/next available queue slot/i)).toBeInTheDocument();
    fireEvent.click(dialog.getByRole("button", { name: /instagram/i }));
    fireEvent.click(dialog.getByRole("button", { name: /^Schedule$/i }));
    await waitFor(() => {
      expect(m.schedulePost.mutateAsync).toHaveBeenCalled();
    });
    const [scheduleCall] = m.schedulePost.mutateAsync.mock.calls;
    const scheduleArg = scheduleCall?.[0] as { input: SchedulePostInput } | undefined;
    expect(scheduleArg?.input.scheduledTime).toBe("2026-03-02T10:00:00.000Z");
  });

  it("shows a day as already scheduled (cannot be re-scheduled)", () => {
    state.projects = { ...resetQuery(), data: [project] };
    state.calendars = {
      ...resetQuery(),
      data: [
        {
          ...savedCalendar,
          calendar: {
            ...calendar,
            days: [{ ...calendar.days[0], scheduledPostId: "post1" }],
          },
        },
      ],
    };
    state.accounts = {
      ...resetQuery(),
      data: [{ platform: "instagram", accountId: "a1", username: "acme", isActive: true }],
    };
    renderWithProviders(<ContentCalendarPage />);
    expect(screen.getByRole("button", { name: /^Scheduled$/ })).toBeDisabled();
  });

  it("edits a scheduled post from the scheduled tab", async () => {
    state.projects = { ...resetQuery(), data: [project] };
    state.scheduled = {
      ...resetQuery(),
      data: [
        {
          id: "post1",
          content: "old",
          scheduledFor: "2026-03-02T10:00:00.000Z",
          status: "scheduled",
          platforms: [],
        },
      ],
    };
    m.editScheduledPost.mutateAsync.mockResolvedValue(undefined);
    renderWithProviders(<ContentCalendarPage />);
    fireEvent.click(screen.getByRole("button", { name: "Scheduled posts" }));
    fireEvent.click(screen.getByLabelText("Edit post"));
    fireEvent.change(screen.getByDisplayValue("old"), { target: { value: "new" } });
    fireEvent.click(screen.getByRole("button", { name: /^Save$/i }));
    await waitFor(() => {
      expect(m.editScheduledPost.mutateAsync).toHaveBeenCalled();
    });
  });

  it("enables scheduling when no profile exists yet", async () => {
    const noProfile = { ...project, lateProfileId: undefined };
    state.projects = { ...resetQuery(), data: [noProfile] };
    m.createProfile.mutateAsync.mockResolvedValue("pr-new");
    m.updateProject.mutateAsync.mockResolvedValue(undefined);
    renderWithProviders(<ContentCalendarPage />);
    fireEvent.click(screen.getByRole("button", { name: /Enable scheduling/i }));
    await waitFor(() => {
      expect(m.createProfile.mutateAsync).toHaveBeenCalledWith("Acme");
    });
    expect(m.updateProject.mutateAsync).toHaveBeenCalled();
  });
});
