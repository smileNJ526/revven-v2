/**
 * @file Content Calendar page — orchestrates the feature slice on the v2 foundation.
 * @layer page
 *
 * Allowed imports: @/v2/*, @/shared/*, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Owns the request lifecycle: it wires the feature hooks to the presentational
 * components (project context, news-jacking, AI generation, calendar editing,
 * image generation, and social scheduling), surfacing real backend errors.
 */
import { CalendarDaysIcon, SparklesIcon } from "@heroicons/react/24/outline";
import { useEffect, useMemo, useState, type ReactElement } from "react";
import { useAuth } from "@/shared/auth";
import { toApiError } from "@/v2/api/errors";
import { notify } from "@/v2/components/notifications/notify";
import { getNextQueueSlot } from "@/v2/features/content-calendar/api";
import { CalendarDisplay } from "@/v2/features/content-calendar/CalendarDisplay";
import { ConnectedAccountsManager } from "@/v2/features/content-calendar/ConnectedAccountsManager";
import {
  CONTENT_ANGLE_LABELS,
  getScheduledDateTime,
  WEEK_DAYS,
} from "@/v2/features/content-calendar/constants";
import { NewsFetcher } from "@/v2/features/content-calendar/NewsFetcher";
import { ProjectModal } from "@/v2/features/content-calendar/ProjectModal";
import { ProjectSelector } from "@/v2/features/content-calendar/ProjectSelector";
import { ScheduledPostsView } from "@/v2/features/content-calendar/ScheduledPostsView";
import { SchedulingModal } from "@/v2/features/content-calendar/SchedulingModal";
import type {
  BusinessProject,
  CalendarDay,
  GeneratedCalendar,
  GenerationMode,
  NewsArticle,
  ProjectInput,
  SchedulePostInput,
} from "@/v2/features/content-calendar/types";
import {
  useBrandVoiceOptions,
  useCalendars,
  useCancelScheduledPost,
  useConnectAccount,
  useConnectedAccounts,
  useCreateProject,
  useCreateSchedulingProfile,
  useDeleteProject,
  useDisconnectAccount,
  useEditScheduledPost,
  useFetchNews,
  useGenerateCalendar,
  useGenerateImage,
  useProjects,
  useSchedulePost,
  useScheduledPosts,
  useUpdateCalendarData,
  useUpdateProject,
} from "@/v2/features/content-calendar/useContentCalendar";

const INPUT_CLASS =
  "block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

type ActiveTab = "calendar" | "scheduled";

/** The Content Calendar tool page. */
export function ContentCalendarPage(): ReactElement {
  const { user } = useAuth();
  const userId = user?.id;

  const projectsQuery = useProjects(userId);
  const brandVoicesQuery = useBrandVoiceOptions(userId);

  const [selectedProjectId, setSelectedProjectId] = useState<string | undefined>(undefined);
  const projects = useMemo(() => projectsQuery.data ?? [], [projectsQuery.data]);
  const selectedProject = projects.find((project) => project.id === selectedProjectId);

  useEffect(() => {
    const first = projects[0];
    if (selectedProjectId === undefined && first !== undefined) {
      setSelectedProjectId(first.id);
    }
  }, [projects, selectedProjectId]);

  // Project modal ------------------------------------------------------------
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<BusinessProject | null>(null);
  const createProject = useCreateProject(userId);
  const updateProject = useUpdateProject(userId);
  const deleteProject = useDeleteProject(userId);
  const createProfile = useCreateSchedulingProfile();

  async function handleSaveProject(input: ProjectInput): Promise<void> {
    try {
      let lateProfileId = input.lateProfileId;
      if (input.lateEnabled && lateProfileId === "") {
        lateProfileId = await createProfile.mutateAsync(input.businessName);
      }
      const resolved: ProjectInput = { ...input, lateProfileId };
      if (editingProject === null) {
        const created = await createProject.mutateAsync(resolved);
        setSelectedProjectId(created.id);
      } else {
        await updateProject.mutateAsync({ id: editingProject.id, input: resolved });
      }
      setProjectModalOpen(false);
      setEditingProject(null);
      notify.success("Project saved");
    } catch (error) {
      notify.danger("Couldn't save project", { description: toApiError(error).message });
    }
  }

  async function handleDeleteProject(project: BusinessProject): Promise<void> {
    try {
      await deleteProject.mutateAsync(project.id);
      if (selectedProjectId === project.id) {
        setSelectedProjectId(undefined);
        setCalendar(null);
        setCalendarId(null);
      }
      notify.success("Project deleted");
    } catch (error) {
      notify.danger("Couldn't delete project", { description: toApiError(error).message });
    }
  }

  // News-jacking -------------------------------------------------------------
  const fetchNews = useFetchNews();
  const [articles, setArticles] = useState<readonly NewsArticle[]>([]);
  const [selectedUrls, setSelectedUrls] = useState<ReadonlySet<string>>(new Set());

  async function handleFetchNews(query: string): Promise<void> {
    try {
      const result = await fetchNews.mutateAsync({ query });
      setArticles(result);
      if (result.length === 0) {
        notify.info("No articles found", { description: "Try a broader search." });
      }
    } catch (error) {
      notify.danger("Couldn't fetch news", { description: toApiError(error).message });
    }
  }

  function toggleArticle(article: NewsArticle): void {
    setSelectedUrls((current) => {
      const next = new Set(current);
      if (next.has(article.url)) {
        next.delete(article.url);
      } else {
        next.add(article.url);
      }
      return next;
    });
  }

  // Generation ---------------------------------------------------------------
  const [mode, setMode] = useState<GenerationMode>("week");
  const [contentAngle, setContentAngle] = useState<string>(WEEK_DAYS[0]);
  const [weeklyFocus, setWeeklyFocus] = useState("");
  const [calendar, setCalendar] = useState<GeneratedCalendar | null>(null);
  const [calendarId, setCalendarId] = useState<string | null>(null);
  const generateCalendar = useGenerateCalendar();

  // Load the most recent saved calendar when a project is selected.
  const calendarsQuery = useCalendars(userId, selectedProjectId);
  const savedCalendars = useMemo(() => calendarsQuery.data ?? [], [calendarsQuery.data]);
  useEffect(() => {
    const latest = savedCalendars[0];
    if (latest !== undefined) {
      setCalendar(latest.calendar);
      setCalendarId(latest.id);
    } else {
      setCalendar(null);
      setCalendarId(null);
    }
  }, [savedCalendars]);

  async function handleGenerate(): Promise<void> {
    if (userId === undefined || selectedProject === undefined) {
      return;
    }
    const brandVoiceOption = brandVoicesQuery.data?.find(
      (option) => option.id === selectedProject.brandVoiceId,
    );
    try {
      const result = await generateCalendar.mutateAsync({
        userId,
        mode,
        project: selectedProject,
        brandVoiceOption,
        selectedArticles: articles.filter((article) => selectedUrls.has(article.url)),
        weeklyFocus,
        contentAngle,
      });
      setCalendar(result.calendar);
      setCalendarId(result.saved?.id ?? null);
      if (result.saved === null) {
        notify.warning("Calendar generated but not saved", {
          description: "Your edits won't persist until it saves. Try regenerating.",
        });
      } else {
        notify.success("Calendar generated");
      }
    } catch (error) {
      notify.danger("Generation failed", { description: toApiError(error).message });
    }
  }

  // Calendar editing + image gen ---------------------------------------------
  const updateCalendarData = useUpdateCalendarData();
  const generateImage = useGenerateImage();
  const [generatingIndex, setGeneratingIndex] = useState<number | null>(null);

  function persist(next: GeneratedCalendar): void {
    if (calendarId !== null) {
      updateCalendarData.mutate(
        { id: calendarId, calendar: next },
        {
          onError: (error) => {
            notify.danger("Couldn't save edit", { description: toApiError(error).message });
          },
        },
      );
    }
  }

  function updateDay(index: number, patch: Partial<CalendarDay>): void {
    if (calendar === null) {
      return;
    }
    const days = calendar.days.map((day, i) => (i === index ? { ...day, ...patch } : day));
    const next: GeneratedCalendar = { ...calendar, days };
    setCalendar(next);
    persist(next);
  }

  async function handleGenerateImage(index: number, prompt: string): Promise<void> {
    if (prompt.trim() === "") {
      return;
    }
    setGeneratingIndex(index);
    try {
      const imageUrl = await generateImage.mutateAsync(prompt);
      updateDay(index, { imageUrl });
      notify.success("Image generated");
    } catch (error) {
      notify.danger("Image generation failed", { description: toApiError(error).message });
    } finally {
      setGeneratingIndex(null);
    }
  }

  // Social scheduling --------------------------------------------------------
  const profileId = selectedProject?.lateProfileId;
  const accountsQuery = useConnectedAccounts(profileId);
  const accounts = accountsQuery.data ?? [];
  const connectAccount = useConnectAccount();
  const disconnectAccount = useDisconnectAccount(profileId);
  const schedulePost = useSchedulePost();
  const editScheduledPost = useEditScheduledPost();
  const cancelScheduledPost = useCancelScheduledPost();
  const [activeTab, setActiveTab] = useState<ActiveTab>("calendar");
  const [connecting, setConnecting] = useState<string | undefined>(undefined);
  const [schedulingIndex, setSchedulingIndex] = useState<number | null>(null);

  const rangeStart = useMemo(() => new Date().toISOString(), []);
  const rangeEnd = useMemo(() => {
    const end = new Date(rangeStart);
    end.setDate(end.getDate() + 60);
    return end.toISOString();
  }, [rangeStart]);
  const scheduledQuery = useScheduledPosts(
    profileId,
    activeTab === "scheduled" ? rangeStart : undefined,
    activeTab === "scheduled" ? rangeEnd : undefined,
  );

  async function handleEnableScheduling(): Promise<void> {
    if (selectedProject === undefined) {
      return;
    }
    try {
      const newProfileId = await createProfile.mutateAsync(selectedProject.businessName);
      await updateProject.mutateAsync({
        id: selectedProject.id,
        input: {
          projectName: selectedProject.projectName,
          businessName: selectedProject.businessName,
          industry: selectedProject.industry,
          targetAudience: selectedProject.targetAudience,
          mainOffering: selectedProject.mainOffering,
          uniqueValue: selectedProject.uniqueValue,
          brandVoice: selectedProject.brandVoice,
          primaryGoal: selectedProject.primaryGoal,
          platform: selectedProject.platform,
          knowledgeBase: selectedProject.knowledgeBase ?? "",
          brandVoiceId: selectedProject.brandVoiceId ?? "",
          lateEnabled: true,
          lateProfileId: newProfileId,
          autoScheduleEnabled: selectedProject.autoScheduleEnabled ?? false,
          useQueue: selectedProject.useQueue ?? false,
        },
      });
      notify.success("Scheduling enabled");
    } catch (error) {
      notify.danger("Couldn't enable scheduling", { description: toApiError(error).message });
    }
  }

  async function handleConnect(platform: string): Promise<void> {
    if (profileId === undefined) {
      return;
    }
    setConnecting(platform);
    try {
      const url = await connectAccount.mutateAsync({
        platform,
        profileId,
        redirectUrl: window.location.href,
      });
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (error) {
      notify.danger("Couldn't start connection", { description: toApiError(error).message });
    } finally {
      setConnecting(undefined);
    }
  }

  async function handleDisconnect(accountId: string): Promise<void> {
    try {
      await disconnectAccount.mutateAsync(accountId);
      notify.success("Account disconnected");
    } catch (error) {
      notify.danger("Couldn't disconnect", { description: toApiError(error).message });
    }
  }

  async function handleSchedule(input: SchedulePostInput): Promise<void> {
    if (profileId === undefined || schedulingIndex === null) {
      return;
    }
    const index = schedulingIndex;
    try {
      const post = await schedulePost.mutateAsync({ profileId, input });
      // Persist the scheduled post id onto the day so the calendar shows it as
      // scheduled and cannot be re-scheduled.
      updateDay(index, { scheduledPostId: post.id });
      setSchedulingIndex(null);
      notify.success(input.publishNow === true ? "Post published" : "Post scheduled");
    } catch (error) {
      notify.danger("Couldn't schedule post", { description: toApiError(error).message });
    }
  }

  async function handleEditScheduled(
    postId: string,
    updates: { caption?: string; scheduledTime?: string },
  ): Promise<void> {
    try {
      await editScheduledPost.mutateAsync({ postId, updates });
      void scheduledQuery.refetch();
      notify.success("Post updated");
    } catch (error) {
      notify.danger("Couldn't update post", { description: toApiError(error).message });
    }
  }

  async function handleCancelScheduled(postId: string): Promise<void> {
    try {
      await cancelScheduledPost.mutateAsync(postId);
      void scheduledQuery.refetch();
      notify.success("Post cancelled");
    } catch (error) {
      notify.danger("Couldn't cancel post", { description: toApiError(error).message });
    }
  }

  const scheduledDay =
    schedulingIndex !== null && calendar !== null
      ? calendar.days[schedulingIndex] ?? null
      : null;
  const defaultScheduleTime = useMemo(() => {
    // Queue-mode projects default to the next queue slot; otherwise the modal
    // seeds from the selected day's suggested post time.
    if (selectedProject?.useQueue === true) {
      return getNextQueueSlot(new Date());
    }
    if (scheduledDay !== null && calendar !== null) {
      return getScheduledDateTime(calendar.weekRange, scheduledDay.day, scheduledDay.bestPostTime);
    }
    return getNextQueueSlot(new Date());
  }, [scheduledDay, calendar, selectedProject]);

  const schedulingEnabled = profileId !== undefined && profileId !== "";

  // Days already scheduled, keyed by day name, derived from the stored calendar.
  const scheduledMap = useMemo(() => {
    const map = new Map<string, string>();
    if (calendar !== null) {
      for (const day of calendar.days) {
        if (day.scheduledPostId !== undefined && day.scheduledPostId !== "") {
          map.set(day.day, day.scheduledPostId);
        }
      }
    }
    return map;
  }, [calendar]);

  // Render -------------------------------------------------------------------
  function renderBody(): ReactElement {
    if (projectsQuery.isLoading) {
      return <p className="text-sm text-muted-foreground">Loading your projects…</p>;
    }
    if (projectsQuery.isError) {
      return (
        <div className="rounded-lg border border-destructive/50 bg-destructive/5 p-4">
          <p className="text-sm text-destructive">
            {toApiError(projectsQuery.error).message}
          </p>
          <button
            type="button"
            onClick={() => {
              void projectsQuery.refetch();
            }}
            className="mt-2 rounded-md border px-3 py-1.5 text-sm font-medium hover:bg-muted"
          >
            Retry
          </button>
        </div>
      );
    }
    if (projects.length === 0) {
      return (
        <div className="rounded-lg border border-dashed p-8 text-center">
          <CalendarDaysIcon className="mx-auto h-10 w-10 text-muted-foreground" />
          <h2 className="mt-3 text-base font-semibold">Create your first project</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Add a business profile to start generating content calendars.
          </p>
          <button
            type="button"
            onClick={() => {
              setEditingProject(null);
              setProjectModalOpen(true);
            }}
            className="mt-4 inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            New project
          </button>
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-6">
        <ProjectSelector
          projects={projects}
          selectedProjectId={selectedProjectId}
          onSelect={setSelectedProjectId}
          onNew={() => {
            setEditingProject(null);
            setProjectModalOpen(true);
          }}
          onEdit={(project) => {
            setEditingProject(project);
            setProjectModalOpen(true);
          }}
          onDelete={(project) => {
            void handleDeleteProject(project);
          }}
        />

        <section className="rounded-lg border bg-card p-5 text-card-foreground">
          <h2 className="text-sm font-semibold">Generate content</h2>
          <div className="mt-3 flex flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setMode("week");
                }}
                className={`rounded-md border px-3 py-1.5 text-sm font-medium transition-colors ${
                  mode === "week"
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-input hover:bg-muted"
                }`}
              >
                Full week
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("single");
                }}
                className={`rounded-md border px-3 py-1.5 text-sm font-medium transition-colors ${
                  mode === "single"
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-input hover:bg-muted"
                }`}
              >
                Single post
              </button>
            </div>

            {mode === "single" ? (
              <div>
                <label htmlFor="cc-angle" className="mb-1 block text-sm font-medium text-foreground">
                  Content angle
                </label>
                <select
                  id="cc-angle"
                  className={INPUT_CLASS}
                  value={contentAngle}
                  onChange={(event) => {
                    setContentAngle(event.target.value);
                  }}
                >
                  {WEEK_DAYS.map((day) => (
                    <option key={day} value={day}>
                      {day} — {CONTENT_ANGLE_LABELS[day]}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label htmlFor="cc-focus" className="mb-1 block text-sm font-medium text-foreground">
                  Custom weekly focus (optional)
                </label>
                <input
                  id="cc-focus"
                  className={INPUT_CLASS}
                  placeholder="e.g. Launching our summer sale"
                  value={weeklyFocus}
                  onChange={(event) => {
                    setWeeklyFocus(event.target.value);
                  }}
                />
              </div>
            )}

            <NewsFetcher
              articles={articles}
              isFetching={fetchNews.isPending}
              selectedUrls={selectedUrls}
              onFetch={(query) => {
                void handleFetchNews(query);
              }}
              onToggle={toggleArticle}
            />

            <button
              type="button"
              disabled={generateCalendar.isPending || selectedProject === undefined}
              onClick={() => {
                void handleGenerate();
              }}
              className="inline-flex w-fit items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            >
              <SparklesIcon className="h-4 w-4" />
              {generateCalendar.isPending
                ? "Generating…"
                : mode === "week"
                  ? "Generate weekly calendar"
                  : "Generate post"}
            </button>
          </div>
        </section>

        <ConnectedAccountsManager
          profileId={profileId}
          accounts={accounts}
          isLoading={accountsQuery.isLoading}
          isEnabling={createProfile.isPending || updateProject.isPending}
          connectingPlatform={connecting}
          onEnableScheduling={() => {
            void handleEnableScheduling();
          }}
          onConnect={(platform) => {
            void handleConnect(platform);
          }}
          onDisconnect={(accountId) => {
            void handleDisconnect(accountId);
          }}
        />

        <div className="flex gap-2 border-b border-border">
          <button
            type="button"
            onClick={() => {
              setActiveTab("calendar");
            }}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors ${
              activeTab === "calendar"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            Calendar
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab("scheduled");
            }}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors ${
              activeTab === "scheduled"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            Scheduled posts
          </button>
        </div>

        {activeTab === "calendar" ? (
          calendar === null ? (
            <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
              No calendar yet. Generate one to get started.
            </div>
          ) : (
            <CalendarDisplay
              calendar={calendar}
              scheduledMap={scheduledMap}
              generatingIndex={generatingIndex}
              onGenerateImage={(index, prompt) => {
                void handleGenerateImage(index, prompt);
              }}
              onUpdateDay={updateDay}
              onSchedule={
                schedulingEnabled
                  ? (index) => {
                      setSchedulingIndex(index);
                    }
                  : undefined
              }
            />
          )
        ) : (
          <ScheduledPostsView
            posts={scheduledQuery.data ?? []}
            isLoading={scheduledQuery.isLoading}
            onEdit={(postId, updates) => {
              void handleEditScheduled(postId, updates);
            }}
            onCancel={(postId) => {
              void handleCancelScheduled(postId);
            }}
          />
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6">
      <header className="flex items-center gap-3">
        <span className="inline-flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10">
          <CalendarDaysIcon className="h-6 w-6 text-primary" />
        </span>
        <div>
          <h1 className="text-xl font-semibold text-foreground">Content Calendar</h1>
          <p className="text-sm text-muted-foreground">
            Generate a week of on-brand social posts, edit them, and schedule to your accounts.
          </p>
        </div>
      </header>

      {renderBody()}

      <ProjectModal
        isOpen={projectModalOpen}
        onClose={() => {
          setProjectModalOpen(false);
          setEditingProject(null);
        }}
        onSave={(input) => {
          void handleSaveProject(input);
        }}
        editingProject={editingProject}
        brandVoices={brandVoicesQuery.data ?? []}
        canSchedule={userId !== undefined}
        isSaving={createProject.isPending || updateProject.isPending}
      />

      <SchedulingModal
        isOpen={schedulingIndex !== null}
        day={
          scheduledDay === null
            ? null
            : { caption: scheduledDay.caption, imageUrl: scheduledDay.imageUrl }
        }
        accounts={accounts}
        isScheduling={schedulePost.isPending}
        defaultTime={defaultScheduleTime}
        useQueue={selectedProject?.useQueue ?? false}
        onClose={() => {
          setSchedulingIndex(null);
        }}
        onSchedule={(input) => {
          void handleSchedule(input);
        }}
      />
    </div>
  );
}
