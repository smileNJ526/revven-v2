/**
 * @file Content Calendar service: the ONLY place touching `@/shared/supabase`
 *   and the ONLY place invoking edge functions. Every failure is normalized to
 *   {@link ApiError} by reading the real message from non-2xx response bodies.
 * @layer feature:content-calendar (api)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Covers: content-project CRUD, read-only brand-voice / knowledge-base context,
 * saved-calendar CRUD, AI weekly + single-post generation (the parallel per-day
 * flow with deterministic fallbacks), per-post image generation, news-jacking,
 * and the full Late social-scheduling set.
 */
import { getFunctionAuthHeaders } from "@/shared/function-auth";
import { BRAND_VOICE_QUESTIONS } from "@/shared/brand-voice-questions";
import { supabase, type Json, type Tables, type TablesInsert } from "@/shared/supabase";
import { ApiError, toApiError } from "@/v2/api/errors";
import {
  buildFallbackCalendarDay,
  getCurrentWeekRange,
  getNextHourSlot,
  WEEK_DAYS,
  type WeekDay,
} from "@/v2/features/content-calendar/constants";
import type {
  BrandVoiceData,
  BrandVoiceOption,
  BusinessProject,
  CalendarDay,
  ConnectedAccount,
  GeneratedCalendar,
  GenerationMode,
  NewsArticle,
  ProjectInput,
  SavedCalendar,
  SchedulePostInput,
  ScheduledPost,
} from "@/v2/features/content-calendar/types";

/** The shape `supabase.functions.invoke` collapses to, incl. the raw response. */
interface InvokeResult<T> {
  data: T | null;
  error: unknown;
  response?: Response;
}

/** A value that exposes a `json()` reader (a `Response` or supabase error context). */
interface ResponseLike {
  json: () => Promise<unknown>;
}

function asResponseLike(value: unknown): ResponseLike | null {
  if (
    typeof value === "object" &&
    value !== null &&
    "json" in value &&
    typeof (value as { json: unknown }).json === "function"
  ) {
    return value as ResponseLike;
  }
  return null;
}

/** Pulls a human message from a parsed edge-function error body. */
function extractErrorMessage(body: unknown): string | null {
  if (typeof body === "string" && body.trim() !== "") {
    return body;
  }
  if (typeof body === "object" && body !== null) {
    const record = body as { error?: unknown; message?: unknown };
    if (typeof record.error === "string" && record.error !== "") {
      return record.error;
    }
    if (typeof record.message === "string" && record.message !== "") {
      return record.message;
    }
  }
  return null;
}

/**
 * Normalizes an edge-function failure: reads the real message from the non-2xx
 * response body (available as the top-level `response` or on `error.context`),
 * else falls back to the library error.
 */
async function toEdgeFunctionError(
  error: unknown,
  response: Response | undefined,
  code: string,
): Promise<ApiError> {
  const context = (error as { context?: unknown } | null)?.context;
  const resp = asResponseLike(response) ?? asResponseLike(context);
  if (resp !== null) {
    try {
      const body = await resp.json();
      const message = extractErrorMessage(body);
      if (message !== null) {
        return new ApiError(message, code);
      }
    } catch {
      // Body was not JSON — fall through to the library error.
    }
  }
  return toApiError(error);
}

/**
 * Invokes an edge function, returning its JSON payload or throwing an
 * {@link ApiError} carrying the real backend message.
 */
async function invokeFunction<T>(
  name: string,
  body: Record<string, unknown>,
  code: string,
  headers?: Record<string, string>,
): Promise<T> {
  const { data, error, response } = (await supabase.functions.invoke<T>(name, {
    body,
    ...(headers === undefined ? {} : { headers }),
  })) as InvokeResult<T>;

  if (error !== null && error !== undefined) {
    throw await toEdgeFunctionError(error, response, code);
  }
  if (data === null) {
    throw new ApiError("No response from the server. Please try again.", code);
  }
  return data;
}

// --- Project CRUD ------------------------------------------------------------

type ProjectRow = Tables<"content_calendar_projects">;

function rowToProject(row: ProjectRow): BusinessProject {
  return {
    id: row.id,
    projectName: row.project_name,
    businessName: row.business_name,
    industry: row.industry,
    targetAudience: row.target_audience,
    mainOffering: row.main_offering,
    uniqueValue: row.unique_value,
    brandVoice: row.brand_voice,
    primaryGoal: row.primary_goal,
    knowledgeBase: row.knowledge_base ?? undefined,
    platform: row.platform,
    lateProfileId: row.late_profile_id ?? undefined,
    autoScheduleEnabled: row.auto_schedule_enabled,
    useQueue: row.use_queue,
    brandVoiceId: row.brand_voice_id ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function inputToDbPayload(input: ProjectInput): Omit<TablesInsert<"content_calendar_projects">, "user_id"> {
  return {
    project_name: input.projectName,
    business_name: input.businessName,
    industry: input.industry || "",
    target_audience: input.targetAudience || "",
    main_offering: input.mainOffering || "",
    unique_value: input.uniqueValue || "",
    brand_voice: input.brandVoice || "",
    primary_goal: input.primaryGoal || "",
    knowledge_base: input.knowledgeBase || null,
    platform: input.platform || "",
    late_profile_id: input.lateProfileId || null,
    auto_schedule_enabled: input.autoScheduleEnabled,
    use_queue: input.useQueue,
    brand_voice_id: input.brandVoiceId || null,
  };
}

/** Lists a user's content projects, newest first. */
export async function listProjects(userId: string): Promise<BusinessProject[]> {
  const { data, error } = await supabase
    .from("content_calendar_projects")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error !== null) {
    throw toApiError(error);
  }
  return data.map(rowToProject);
}

/** Creates a content project for a user. */
export async function createProject(userId: string, input: ProjectInput): Promise<BusinessProject> {
  const { data, error } = await supabase
    .from("content_calendar_projects")
    .insert({ ...inputToDbPayload(input), user_id: userId })
    .select()
    .single();
  if (error !== null) {
    throw toApiError(error);
  }
  return rowToProject(data);
}

/** Updates an existing content project. */
export async function updateProject(id: string, input: ProjectInput): Promise<BusinessProject> {
  const { data, error } = await supabase
    .from("content_calendar_projects")
    .update(inputToDbPayload(input))
    .eq("id", id)
    .select()
    .single();
  if (error !== null) {
    throw toApiError(error);
  }
  return rowToProject(data);
}

/** Deletes a content project. */
export async function deleteProject(id: string): Promise<void> {
  const { error } = await supabase.from("content_calendar_projects").delete().eq("id", id);
  if (error !== null) {
    throw toApiError(error);
  }
}

// --- Brand voice / knowledge base (read-only) --------------------------------

/** Lists a user's knowledge bases as brand-voice linking options. */
export async function listBrandVoiceOptions(userId: string): Promise<BrandVoiceOption[]> {
  const { data, error } = await supabase
    .from("knowledge_bases")
    .select("id, name, brand_voice_id")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error !== null) {
    throw toApiError(error);
  }
  return data.map((row) => ({
    id: row.id,
    name: row.name,
    brandVoiceId: row.brand_voice_id ?? null,
    type: row.brand_voice_id !== null ? "brand_voice" : "knowledge_base",
  }));
}

/** Fetches and concatenates a knowledge base's document chunks. */
async function fetchKnowledgeBaseContent(kbId: string): Promise<string> {
  const { data, error } = await supabase
    .from("knowledge_base_chunks")
    .select("content")
    .eq("kb_id", kbId)
    .order("chunk_index", { ascending: true });
  if (error !== null) {
    throw toApiError(error);
  }
  return data.map((row) => row.content).join("\n\n");
}

function formatModule(entries: Array<{ question: string; answer: string }>): string {
  return entries.map((entry) => `Q: ${entry.question}\nA: ${entry.answer}`).join("\n\n");
}

/** Fetches a structured brand voice, grouping responses by interview module. */
async function fetchBrandVoiceData(brandVoiceId: string): Promise<BrandVoiceData | null> {
  const { data, error } = await supabase
    .from("brand_voice_responses")
    .select("question_id, response_text")
    .eq("brand_voice_id", brandVoiceId);
  if (error !== null) {
    throw toApiError(error);
  }
  if (data.length === 0) {
    return null;
  }

  const moduleResponses: Record<string, Array<{ question: string; answer: string }>> = {};
  for (const response of data) {
    const question = BRAND_VOICE_QUESTIONS.find((q) => q.id === response.question_id);
    if (question !== undefined && response.response_text !== null && response.response_text !== "") {
      const bucket = moduleResponses[question.module] ?? [];
      bucket.push({ question: question.question, answer: response.response_text });
      moduleResponses[question.module] = bucket;
    }
  }

  return {
    productDetails: formatModule(moduleResponses["Product/Offer Details"] ?? []),
    audienceInsights: formatModule(moduleResponses["Audience Intelligence"] ?? []),
    storyCredibility: formatModule(moduleResponses["Your Story & Credibility"] ?? []),
    proofResults: formatModule(moduleResponses["Proof & Results"] ?? []),
    stylePreferences: formatModule(moduleResponses["Copywriting Style Selection"] ?? []),
    positioning: formatModule(moduleResponses["Competitive Positioning"] ?? []),
  };
}

// --- Saved calendars ---------------------------------------------------------

type CalendarRow = Tables<"content_calendars">;

function rowToSavedCalendar(row: CalendarRow): SavedCalendar {
  return {
    id: row.id,
    projectId: row.project_id,
    projectName: row.project_name,
    businessName: row.business_name,
    weekRange: row.week_range,
    calendar: row.calendar_data as unknown as GeneratedCalendar,
    createdAt: row.created_at,
  };
}

/** Lists a user's saved calendars for a project, newest first. */
export async function listCalendars(userId: string, projectId: string): Promise<SavedCalendar[]> {
  const { data, error } = await supabase
    .from("content_calendars")
    .select("*")
    .eq("user_id", userId)
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });
  if (error !== null) {
    throw toApiError(error);
  }
  return data.map(rowToSavedCalendar);
}

/** Persists a generated calendar for a project. */
export async function saveCalendar(
  userId: string,
  project: BusinessProject,
  calendar: GeneratedCalendar,
): Promise<SavedCalendar> {
  const { data, error } = await supabase
    .from("content_calendars")
    .insert({
      user_id: userId,
      project_id: project.id,
      project_name: project.projectName,
      business_name: project.businessName,
      week_range: calendar.weekRange,
      calendar_data: calendar as unknown as Json,
    })
    .select()
    .single();
  if (error !== null) {
    throw toApiError(error);
  }
  return rowToSavedCalendar(data);
}

/** Overwrites a saved calendar's stored payload (after inline edits). */
export async function updateCalendarData(id: string, calendar: GeneratedCalendar): Promise<void> {
  const { error } = await supabase
    .from("content_calendars")
    .update({ calendar_data: calendar as unknown as Json })
    .eq("id", id);
  if (error !== null) {
    throw toApiError(error);
  }
}

/** Deletes a saved calendar. */
export async function deleteCalendar(id: string): Promise<void> {
  const { error } = await supabase.from("content_calendars").delete().eq("id", id);
  if (error !== null) {
    throw toApiError(error);
  }
}

// --- AI generation -----------------------------------------------------------

/** The edge response for a single generation call. */
interface GenerationResponse {
  calendar?: GeneratedCalendar;
  reqId?: string;
}

/** Everything needed to generate a calendar (or single post). */
export interface GenerateCalendarParams {
  /** The owning user's id. */
  readonly userId: string;
  /** "week" (seven parallel days) or "single" (one post). */
  readonly mode: GenerationMode;
  /** The business context to generate for. */
  readonly project: BusinessProject;
  /** The linked KB/brand-voice option, if the project has one. */
  readonly brandVoiceOption?: BrandVoiceOption;
  /** News articles selected to steer generation. */
  readonly selectedArticles: readonly NewsArticle[];
  /** Optional custom weekly focus. */
  readonly weeklyFocus: string;
  /** The content angle for single-post mode. */
  readonly contentAngle: string;
}

/** The generation outcome: the calendar plus its auto-save result (or null). */
export interface GenerateCalendarResult {
  /** The generated calendar. */
  readonly calendar: GeneratedCalendar;
  /** The auto-saved row, or null when the save failed. */
  readonly saved: SavedCalendar | null;
}

async function resolveContext(
  params: GenerateCalendarParams,
): Promise<{ brandVoice: BrandVoiceData | null; knowledgeBaseContent: string }> {
  const { project, brandVoiceOption } = params;
  if (project.brandVoiceId === undefined || project.brandVoiceId === "") {
    return { brandVoice: null, knowledgeBaseContent: "" };
  }
  if (brandVoiceOption?.brandVoiceId !== undefined && brandVoiceOption.brandVoiceId !== null) {
    return { brandVoice: await fetchBrandVoiceData(brandVoiceOption.brandVoiceId), knowledgeBaseContent: "" };
  }
  return { brandVoice: null, knowledgeBaseContent: await fetchKnowledgeBaseContent(project.brandVoiceId) };
}

async function fetchPreviousSummary(userId: string, projectId: string): Promise<string> {
  const { data, error } = await supabase
    .from("content_calendars")
    .select("calendar_data, week_range")
    .eq("user_id", userId)
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(5);
  if (error !== null) {
    return "";
  }
  return data
    .map((row) => {
      const calendar = row.calendar_data as unknown as GeneratedCalendar | null;
      const daySummaries = (calendar?.days ?? [])
        .map((day) => `${day.day}: ${day.angle} - "${(day.caption || "").substring(0, 150)}..."`)
        .join("\n");
      return `Week: ${row.week_range}\n${daySummaries}`;
    })
    .join("\n\n");
}

/**
 * Generates a calendar and auto-saves it. In "week" mode the seven days are
 * generated in parallel batches; a failed day falls back to a deterministic
 * post so the plan is always complete. A failed auto-save yields `saved: null`.
 */
export async function generateCalendar(
  params: GenerateCalendarParams,
): Promise<GenerateCalendarResult> {
  const { userId, mode, project, selectedArticles, weeklyFocus, contentAngle } = params;

  const { brandVoice, knowledgeBaseContent } = await resolveContext(params);
  const previousCalendarSummary = mode === "single" ? "" : await fetchPreviousSummary(userId, project.id);
  const headers = await getFunctionAuthHeaders();

  const baseBody: Record<string, unknown> = {
    project,
    newsArticles: selectedArticles.length > 0 ? selectedArticles : undefined,
    brandVoice,
    knowledgeBaseContent: knowledgeBaseContent !== "" ? knowledgeBaseContent.slice(0, 12000) : "",
    previousCalendarSummary: previousCalendarSummary !== "" ? previousCalendarSummary : undefined,
    customInstructions: weeklyFocus.trim() !== "" ? weeklyFocus.trim() : undefined,
  };

  let calendar: GeneratedCalendar;
  if (mode === "single") {
    const response = await invokeFunction<GenerationResponse>(
      "generate-content-calendar",
      { ...baseBody, generationMode: "single", contentAngle },
      "generate_calendar_error",
      headers,
    );
    if (response.calendar === undefined) {
      throw new ApiError("No calendar data received.", "empty_result");
    }
    calendar = response.calendar;
  } else {
    const days: CalendarDay[] = [];
    const generateDay = async (day: WeekDay): Promise<CalendarDay> => {
      try {
        const response = await invokeFunction<GenerationResponse>(
          "generate-content-calendar",
          { ...baseBody, generationMode: "single", contentAngle: day },
          "generate_calendar_error",
          headers,
        );
        return response.calendar?.days[0] ?? buildFallbackCalendarDay(project, day, weeklyFocus);
      } catch {
        return buildFallbackCalendarDay(project, day, weeklyFocus);
      }
    };
    for (let i = 0; i < WEEK_DAYS.length; i += 2) {
      const batch = WEEK_DAYS.slice(i, i + 2);
      const results = await Promise.all(batch.map(generateDay));
      days.push(...results);
    }
    calendar = {
      businessName: project.businessName,
      weekRange: getCurrentWeekRange(),
      days,
      strategyNotes: {
        contentMix: "Seven daily posts generated independently for higher reliability.",
        keyThemes:
          weeklyFocus.trim() !== ""
            ? weeklyFocus.trim()
            : `${project.mainOffering || project.uniqueValue || project.industry} for ${project.targetAudience || "the target audience"}`,
        conversionPath:
          project.primaryGoal || "Move the audience from awareness to a clear next step.",
      },
    };
  }

  let saved: SavedCalendar | null = null;
  try {
    saved = await saveCalendar(userId, project, calendar);
  } catch {
    saved = null;
  }
  return { calendar, saved };
}

/** Generates a single image from a visual-concept prompt, returning its URL. */
export async function generateImage(prompt: string): Promise<string> {
  const headers = await getFunctionAuthHeaders();
  const data = await invokeFunction<{ imageUrl?: string; error?: string }>(
    "generate-image",
    { prompt, model: "nanoBanana" },
    "generate_image_error",
    headers,
  );
  if (data.error !== undefined && data.error !== "") {
    throw new ApiError(data.error, "generate_image_error");
  }
  if (data.imageUrl === undefined || data.imageUrl === "") {
    throw new ApiError("Image generation failed. Please try again.", "empty_result");
  }
  return data.imageUrl;
}

// --- News-jacking ------------------------------------------------------------

/** Fetches industry-relevant news articles for news-jacking. */
export async function fetchNewsArticles(query: string, fromDate?: string): Promise<NewsArticle[]> {
  const data = await invokeFunction<{ articles?: NewsArticle[]; error?: string }>(
    "fetch-news-articles",
    { query, ...(fromDate === undefined ? {} : { fromDate }) },
    "fetch_news_error",
  );
  if (data.error !== undefined && data.error !== "") {
    throw new ApiError(data.error, "fetch_news_error");
  }
  return data.articles ?? [];
}

// --- Late social scheduling --------------------------------------------------

/** Creates (or fetches) the Late scheduling profile for the current user. */
export async function getOrCreateSchedulingProfile(businessName: string): Promise<string> {
  const headers = await getFunctionAuthHeaders();
  const data = await invokeFunction<{ profileId?: string; error?: string }>(
    "late-get-profile",
    { businessName },
    "late_profile_error",
    headers,
  );
  if (data.error !== undefined && data.error !== "") {
    throw new ApiError(data.error, "late_profile_error");
  }
  if (data.profileId === undefined || data.profileId === "") {
    throw new ApiError("Failed to set up the scheduling profile.", "empty_result");
  }
  return data.profileId;
}

/** Lists the accounts connected to a Late profile. */
export async function listConnectedAccounts(profileId: string): Promise<ConnectedAccount[]> {
  const data = await invokeFunction<{ accounts?: ConnectedAccount[]; error?: string }>(
    "late-get-accounts",
    { profileId },
    "late_accounts_error",
  );
  if (data.error !== undefined && data.error !== "") {
    throw new ApiError(data.error, "late_accounts_error");
  }
  return data.accounts ?? [];
}

/** Returns the OAuth URL to connect a platform account to a profile. */
export async function connectAccount(
  platform: string,
  profileId: string,
  redirectUrl: string,
): Promise<string> {
  const data = await invokeFunction<{ connectUrl?: string; url?: string; error?: string }>(
    "late-connect-account",
    { platform, profileId, redirectUrl },
    "late_connect_error",
  );
  if (data.error !== undefined && data.error !== "") {
    throw new ApiError(data.error, "late_connect_error");
  }
  const url = data.connectUrl ?? data.url;
  if (url === undefined || url === "") {
    throw new ApiError("Failed to start the connection flow.", "empty_result");
  }
  return url;
}

/** Disconnects a connected account from its profile. */
export async function disconnectAccount(accountId: string, profileId: string): Promise<void> {
  const data = await invokeFunction<{ error?: string }>(
    "late-disconnect-account",
    { accountId, profileId },
    "late_disconnect_error",
  );
  if (data.error !== undefined && data.error !== "") {
    throw new ApiError(data.error, "late_disconnect_error");
  }
}

/** Schedules (or immediately publishes) a post through Late. */
export async function schedulePost(profileId: string, input: SchedulePostInput): Promise<ScheduledPost> {
  const data = await invokeFunction<{ post?: ScheduledPost; error?: string }>(
    "late-schedule-post",
    {
      profileId,
      content: input.caption,
      scheduledFor: input.scheduledTime,
      timezone: input.timezone,
      platforms: input.platforms,
      mediaUrls: input.mediaUrls ?? [],
      publishNow: input.publishNow ?? false,
      ...(input.subreddit === undefined ? {} : { subreddit: input.subreddit }),
    },
    "late_schedule_error",
  );
  if (data.error !== undefined && data.error !== "") {
    throw new ApiError(data.error, "late_schedule_error");
  }
  if (data.post === undefined) {
    throw new ApiError("Failed to schedule the post.", "empty_result");
  }
  return data.post;
}

/** Lists scheduled posts for a profile within a date range. */
export async function listScheduledPosts(
  profileId: string,
  startDate: string,
  endDate: string,
): Promise<ScheduledPost[]> {
  const data = await invokeFunction<{ posts?: ScheduledPost[]; error?: string }>(
    "late-get-scheduled-posts",
    { profileId, startDate, endDate },
    "late_list_posts_error",
  );
  if (data.error !== undefined && data.error !== "") {
    throw new ApiError(data.error, "late_list_posts_error");
  }
  return data.posts ?? [];
}

/** Edits a scheduled post's content and/or time. */
export async function editScheduledPost(
  postId: string,
  updates: { caption?: string; scheduledTime?: string },
): Promise<void> {
  const data = await invokeFunction<{ error?: string }>(
    "late-edit-post",
    {
      postId,
      ...(updates.caption === undefined ? {} : { content: updates.caption }),
      ...(updates.scheduledTime === undefined ? {} : { scheduledFor: updates.scheduledTime }),
    },
    "late_edit_post_error",
  );
  if (data.error !== undefined && data.error !== "") {
    throw new ApiError(data.error, "late_edit_post_error");
  }
}

/** Cancels a scheduled post. */
export async function cancelScheduledPost(postId: string): Promise<void> {
  const data = await invokeFunction<{ error?: string }>(
    "late-cancel-post",
    { postId },
    "late_cancel_post_error",
  );
  if (data.error !== undefined && data.error !== "") {
    throw new ApiError(data.error, "late_cancel_post_error");
  }
}

/** The next queue slot for a profile: the top of the next hour. */
export function getNextQueueSlot(now: Date): string {
  return getNextHourSlot(now);
}
