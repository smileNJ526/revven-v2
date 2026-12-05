/**
 * @file Tests (content-calendar): the service — table reads/writes, edge
 *   invocation + payloads, non-2xx→error-body surfacing, the parallel weekly
 *   generation flow with per-day fallback, and the full Late scheduling set.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the `@/shared/supabase` facade and the
 * `@/shared/function-auth` header helper. The invoke mock mirrors real
 * `@supabase/functions-js` semantics: a non-2xx status yields `data: null`, an
 * `error`, and the raw body on `response.json()` (or on `error.context`).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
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
  getNextQueueSlot,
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
} from "@/v2/features/content-calendar/api";
import type { BusinessProject } from "@/v2/features/content-calendar/types";

interface Result {
  data: unknown;
  error: unknown;
}

interface InvokeResponse {
  data: unknown;
  error: unknown;
  response?: { json: () => Promise<unknown> };
}

const db = vi.hoisted(() => ({
  rows: {} as Record<string, unknown[] | null>,
  arrayError: {} as Record<string, unknown>,
  single: {} as Record<string, Result>,
  mutationError: {} as Record<string, unknown>,
  fromCalls: [] as string[],
  insertPayloads: {} as Record<string, unknown>,
  invokeQueue: [] as InvokeResponse[],
  invokeDefault: { data: null as unknown, error: null as unknown } as InvokeResponse,
  invokeCalls: [] as { name: string; options: unknown }[],
}));

vi.mock("@/shared/function-auth", () => ({
  getFunctionAuthHeaders: () => Promise.resolve({ Authorization: "Bearer test" }),
}));

vi.mock("@/shared/supabase", () => ({
  supabase: {
    from: (table: string) => {
      db.fromCalls.push(table);
      const arrayResult = (): Result => ({
        data: db.rows[table] ?? [],
        error: db.arrayError[table] ?? null,
      });
      const singleResult = (): Result => db.single[table] ?? { data: null, error: null };
      const chain: Record<string, unknown> = {
        select: () => chain,
        insert: (payload: unknown) => {
          db.insertPayloads[table] = payload;
          return chain;
        },
        update: (payload: unknown) => {
          db.insertPayloads[table] = payload;
          return chain;
        },
        delete: () => chain,
        eq: () => chain,
        order: () => chain,
        limit: () => chain,
        single: () => Promise.resolve(singleResult()),
        then: (resolve: (value: Result) => unknown, reject: (reason: unknown) => unknown) =>
          Promise.resolve(arrayResult()).then(resolve, reject),
      };
      return chain;
    },
    functions: {
      invoke: (name: string, options: unknown) => {
        db.invokeCalls.push({ name, options });
        const next = db.invokeQueue.length > 0 ? db.invokeQueue.shift() : db.invokeDefault;
        return Promise.resolve(next);
      },
    },
  },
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
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const projectRow = {
  id: "p1",
  project_name: "Launch",
  business_name: "Acme",
  industry: "SaaS",
  target_audience: "founders",
  main_offering: "analytics",
  unique_value: "clarity",
  brand_voice: "Professional",
  primary_goal: "Leads",
  platform: "Instagram",
  knowledge_base: null,
  late_profile_id: null,
  auto_schedule_enabled: false,
  use_queue: false,
  brand_voice_id: null,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};

const oneDay = {
  day: "Monday",
  angle: "MOTIVATION",
  visualConcept: "a clean shot",
  caption: "hello world",
  engagementAngle: "ask a question",
  bestPostTime: "9:00 AM",
  hashtags: ["#a"],
};

function baseParams(overrides: Partial<GenerateCalendarParams> = {}): GenerateCalendarParams {
  return {
    userId: "u1",
    mode: "week",
    project,
    selectedArticles: [],
    weeklyFocus: "",
    contentAngle: "Monday",
    ...overrides,
  };
}

describe("content-calendar api", () => {
  beforeEach(() => {
    db.rows = {};
    db.arrayError = {};
    db.single = {};
    db.mutationError = {};
    db.fromCalls = [];
    db.insertPayloads = {};
    db.invokeQueue = [];
    db.invokeDefault = { data: null, error: null };
    db.invokeCalls = [];
  });

  describe("projects", () => {
    it("lists mapped projects", async () => {
      db.rows.content_calendar_projects = [projectRow];
      const result = await listProjects("u1");
      expect(result).toHaveLength(1);
      expect(result[0]?.businessName).toBe("Acme");
      expect(result[0]?.knowledgeBase).toBeUndefined();
    });

    it("throws ApiError on a list error", async () => {
      db.arrayError.content_calendar_projects = { message: "boom" };
      await expect(listProjects("u1")).rejects.toBeInstanceOf(ApiError);
    });

    it("creates a project with a mapped db payload", async () => {
      db.single.content_calendar_projects = { data: projectRow, error: null };
      const created = await createProject("u1", {
        projectName: "Launch",
        businessName: "Acme",
        industry: "SaaS",
        targetAudience: "founders",
        mainOffering: "analytics",
        uniqueValue: "clarity",
        brandVoice: "Professional",
        primaryGoal: "Leads",
        platform: "Instagram",
        knowledgeBase: "",
        brandVoiceId: "",
        lateEnabled: false,
        lateProfileId: "",
        autoScheduleEnabled: false,
        useQueue: false,
      });
      expect(created.id).toBe("p1");
      const payload = db.insertPayloads.content_calendar_projects as { user_id?: string };
      expect(payload.user_id).toBe("u1");
    });

    it("throws ApiError when create errors", async () => {
      db.single.content_calendar_projects = { data: null, error: { message: "nope" } };
      await expect(
        createProject("u1", {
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
        }),
      ).rejects.toBeInstanceOf(ApiError);
    });

    it("updates a project", async () => {
      db.single.content_calendar_projects = { data: projectRow, error: null };
      const updated = await updateProject("p1", {
        projectName: "Launch",
        businessName: "Acme",
        industry: "SaaS",
        targetAudience: "founders",
        mainOffering: "analytics",
        uniqueValue: "clarity",
        brandVoice: "Professional",
        primaryGoal: "Leads",
        platform: "Instagram",
        knowledgeBase: "",
        brandVoiceId: "",
        lateEnabled: false,
        lateProfileId: "",
        autoScheduleEnabled: false,
        useQueue: false,
      });
      expect(updated.projectName).toBe("Launch");
    });

    it("deletes a project", async () => {
      await expect(deleteProject("p1")).resolves.toBeUndefined();
      expect(db.fromCalls).toContain("content_calendar_projects");
    });

    it("throws ApiError when delete errors", async () => {
      db.arrayError.content_calendar_projects = { message: "denied" };
      await expect(deleteProject("p1")).rejects.toBeInstanceOf(ApiError);
    });
  });

  describe("brand voice options", () => {
    it("maps knowledge bases into options", async () => {
      db.rows.knowledge_bases = [
        { id: "kb1", name: "Voice", brand_voice_id: "bv1" },
        { id: "kb2", name: "Docs", brand_voice_id: null },
      ];
      const options = await listBrandVoiceOptions("u1");
      expect(options[0]?.type).toBe("brand_voice");
      expect(options[1]?.type).toBe("knowledge_base");
    });

    it("throws ApiError on error", async () => {
      db.arrayError.knowledge_bases = { message: "boom" };
      await expect(listBrandVoiceOptions("u1")).rejects.toBeInstanceOf(ApiError);
    });
  });

  describe("calendars", () => {
    const calendarRow = {
      id: "c1",
      project_id: "p1",
      project_name: "Launch",
      business_name: "Acme",
      week_range: "Jan 1 - Jan 7, 2026",
      calendar_data: { businessName: "Acme", weekRange: "Jan 1 - Jan 7, 2026", days: [], strategyNotes: {} },
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z",
    };

    it("lists saved calendars", async () => {
      db.rows.content_calendars = [calendarRow];
      const result = await listCalendars("u1", "p1");
      expect(result[0]?.id).toBe("c1");
    });

    it("saves a calendar", async () => {
      db.single.content_calendars = { data: calendarRow, error: null };
      const saved = await saveCalendar("u1", project, {
        businessName: "Acme",
        weekRange: "Jan 1 - Jan 7, 2026",
        days: [],
        strategyNotes: { contentMix: "", keyThemes: "", conversionPath: "" },
      });
      expect(saved.id).toBe("c1");
    });

    it("updates calendar data", async () => {
      await expect(
        updateCalendarData("c1", {
          businessName: "Acme",
          weekRange: "r",
          days: [],
          strategyNotes: { contentMix: "", keyThemes: "", conversionPath: "" },
        }),
      ).resolves.toBeUndefined();
    });

    it("throws ApiError when update errors", async () => {
      db.arrayError.content_calendars = { message: "denied" };
      await expect(
        updateCalendarData("c1", {
          businessName: "Acme",
          weekRange: "r",
          days: [],
          strategyNotes: { contentMix: "", keyThemes: "", conversionPath: "" },
        }),
      ).rejects.toBeInstanceOf(ApiError);
    });

    it("deletes a calendar", async () => {
      await expect(deleteCalendar("c1")).resolves.toBeUndefined();
    });
  });

  describe("generateCalendar", () => {
    it("generates a single post and auto-saves", async () => {
      db.invokeDefault = { data: { calendar: { businessName: "Acme", weekRange: "r", days: [oneDay], strategyNotes: { contentMix: "", keyThemes: "", conversionPath: "" } } }, error: null };
      db.single.content_calendars = { data: { id: "c1", project_id: "p1", project_name: "Launch", business_name: "Acme", week_range: "r", calendar_data: {}, created_at: "t", updated_at: "t" }, error: null };
      const result = await generateCalendar(baseParams({ mode: "single" }));
      expect(result.calendar.days).toHaveLength(1);
      expect(result.saved?.id).toBe("c1");
      const singleCalls = db.invokeCalls.filter((c) => c.name === "generate-content-calendar");
      expect(singleCalls).toHaveLength(1);
    });

    it("throws when single generation returns no calendar", async () => {
      db.invokeDefault = { data: { reqId: "x" }, error: null };
      await expect(generateCalendar(baseParams({ mode: "single" }))).rejects.toMatchObject({
        code: "empty_result",
      });
    });

    it("generates a full week via seven invokes and saves", async () => {
      db.invokeDefault = { data: { calendar: { days: [oneDay] } }, error: null };
      db.single.content_calendars = { data: { id: "c2", project_id: "p1", project_name: "Launch", business_name: "Acme", week_range: "r", calendar_data: {}, created_at: "t", updated_at: "t" }, error: null };
      const result = await generateCalendar(baseParams({ mode: "week" }));
      expect(result.calendar.days).toHaveLength(7);
      const genCalls = db.invokeCalls.filter((c) => c.name === "generate-content-calendar");
      expect(genCalls).toHaveLength(7);
    });

    it("uses a fallback day when one day's generation fails", async () => {
      // First day fails (non-2xx), the rest succeed.
      db.invokeQueue = [
        { data: null, error: new Error("boom"), response: { json: () => Promise.resolve({ error: "rate limited" }) } },
        ...Array.from({ length: 6 }, () => ({ data: { calendar: { days: [oneDay] } }, error: null })),
      ];
      db.single.content_calendars = { data: { id: "c3", project_id: "p1", project_name: "Launch", business_name: "Acme", week_range: "r", calendar_data: {}, created_at: "t", updated_at: "t" }, error: null };
      const result = await generateCalendar(baseParams({ mode: "week", weeklyFocus: "launch" }));
      expect(result.calendar.days).toHaveLength(7);
      // The failed (Monday) day falls back to the deterministic caption.
      expect(result.calendar.days[0]?.caption).toContain("launch");
    });

    it("returns saved:null when the auto-save fails", async () => {
      db.invokeDefault = { data: { calendar: { days: [oneDay] } }, error: null };
      db.single.content_calendars = { data: null, error: { message: "insert denied" } };
      const result = await generateCalendar(baseParams({ mode: "week" }));
      expect(result.saved).toBeNull();
    });

    it("resolves structured brand-voice context when linked", async () => {
      db.rows.brand_voice_responses = [{ question_id: "q1", response_text: "answer" }];
      db.invokeDefault = { data: { calendar: { days: [oneDay] } }, error: null };
      db.single.content_calendars = { data: null, error: { message: "skip save" } };
      const linkedProject: BusinessProject = { ...project, brandVoiceId: "kb1" };
      await generateCalendar(
        baseParams({
          mode: "week",
          project: linkedProject,
          brandVoiceOption: { id: "kb1", name: "Voice", brandVoiceId: "bv1", type: "brand_voice" },
        }),
      );
      expect(db.fromCalls).toContain("brand_voice_responses");
    });
  });

  describe("generateImage", () => {
    it("returns the image url", async () => {
      db.invokeDefault = { data: { imageUrl: "https://img/1.png" }, error: null };
      await expect(generateImage("a cat")).resolves.toBe("https://img/1.png");
      expect(db.invokeCalls[0]?.name).toBe("generate-image");
    });

    it("throws when the edge reports an error", async () => {
      db.invokeDefault = { data: { error: "content policy" }, error: null };
      await expect(generateImage("x")).rejects.toMatchObject({ message: "content policy" });
    });

    it("throws empty_result when no url is returned", async () => {
      db.invokeDefault = { data: {}, error: null };
      await expect(generateImage("x")).rejects.toMatchObject({ code: "empty_result" });
    });

    it("surfaces the non-2xx body message", async () => {
      db.invokeDefault = {
        data: null,
        error: new Error("Edge Function returned a non-2xx status code"),
        response: { json: () => Promise.resolve({ error: "quota exceeded" }) },
      };
      await expect(generateImage("x")).rejects.toMatchObject({ message: "quota exceeded" });
    });
  });

  describe("news", () => {
    it("returns articles", async () => {
      db.invokeDefault = { data: { articles: [{ title: "t", description: "d", url: "u", source: "s", publishedAt: "p" }] }, error: null };
      const articles = await fetchNewsArticles("ai");
      expect(articles).toHaveLength(1);
    });

    it("throws on an edge error field", async () => {
      db.invokeDefault = { data: { error: "no key" }, error: null };
      await expect(fetchNewsArticles("ai")).rejects.toMatchObject({ message: "no key" });
    });
  });

  describe("Late scheduling", () => {
    it("gets or creates a profile", async () => {
      db.invokeDefault = { data: { profileId: "pr1" }, error: null };
      await expect(getOrCreateSchedulingProfile("Acme")).resolves.toBe("pr1");
    });

    it("throws when the profile call errors", async () => {
      db.invokeDefault = { data: { error: "late down" }, error: null };
      await expect(getOrCreateSchedulingProfile("Acme")).rejects.toMatchObject({ message: "late down" });
    });

    it("lists connected accounts", async () => {
      db.invokeDefault = { data: { accounts: [{ platform: "instagram", accountId: "a1", username: "acme", isActive: true }] }, error: null };
      const accounts = await listConnectedAccounts("pr1");
      expect(accounts[0]?.platform).toBe("instagram");
    });

    it("returns a connect url", async () => {
      db.invokeDefault = { data: { connectUrl: "https://late/connect" }, error: null };
      await expect(connectAccount("instagram", "pr1", "https://app")).resolves.toBe("https://late/connect");
    });

    it("disconnects an account", async () => {
      db.invokeDefault = { data: {}, error: null };
      await expect(disconnectAccount("a1", "pr1")).resolves.toBeUndefined();
    });

    it("schedules a post", async () => {
      db.invokeDefault = { data: { post: { id: "post1", content: "hi", scheduledFor: "t", status: "scheduled", platforms: [] } }, error: null };
      const post = await schedulePost("pr1", {
        caption: "hi",
        scheduledTime: "2026-03-02T10:00:00.000Z",
        timezone: "UTC",
        platforms: [{ platform: "instagram", accountId: "a1" }],
      });
      expect(post.id).toBe("post1");
    });

    it("lists scheduled posts", async () => {
      db.invokeDefault = { data: { posts: [{ id: "post1", content: "hi", scheduledFor: "t", status: "scheduled", platforms: [] }] }, error: null };
      const posts = await listScheduledPosts("pr1", "start", "end");
      expect(posts).toHaveLength(1);
    });

    it("edits a scheduled post", async () => {
      db.invokeDefault = { data: {}, error: null };
      await expect(editScheduledPost("post1", { caption: "new" })).resolves.toBeUndefined();
    });

    it("cancels a scheduled post", async () => {
      db.invokeDefault = { data: {}, error: null };
      await expect(cancelScheduledPost("post1")).resolves.toBeUndefined();
    });

    it("surfaces the error body from error.context (real supabase shape)", async () => {
      const err = Object.assign(new Error("non-2xx"), {
        context: { json: () => Promise.resolve({ error: "account not found" }) },
      });
      db.invokeDefault = { data: null, error: err };
      await expect(disconnectAccount("a1", "pr1")).rejects.toMatchObject({
        message: "account not found",
      });
    });
  });

  describe("getNextQueueSlot", () => {
    it("returns the next hour slot", () => {
      const slot = getNextQueueSlot(new Date("2026-03-02T10:20:00.000Z"));
      expect(new Date(slot).getMinutes()).toBe(0);
    });
  });
});
