/**
 * @file Overview service: counts + recent items across the user's work tables.
 * @layer feature:overview (api)
 *
 * Allowed imports: @/v2/* (api layer), @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * The home screen's analytics: how much the user has created (prompts,
 * images, videos, content calendars) and their most recent prompts. Counts
 * use head-only exact-count queries (no row payloads).
 */
import { supabase, type Tables } from "@/shared/supabase";
import { toApiError } from "@/v2/api/errors";

/** The subset of a `prompts` row shown in the recent-work list. */
export type RecentPrompt = Pick<Tables<"prompts">, "id" | "title" | "category" | "created_at">;

/** One week's creation count; weekStart is the ISO date of the window's first day. */
export interface WeeklyCount {
  weekStart: string;
  count: number;
}

/** Aggregated counts + recent items for the home overview. */
export interface WorkOverview {
  savedPrompts: number;
  imagesCreated: number;
  videosCreated: number;
  contentCalendars: number;
  recentPrompts: RecentPrompt[];
  /** Trailing 12 weeks of prompt creation, oldest first (feeds the bar chart). */
  promptsPerWeek: WeeklyCount[];
}

const DAY_MS = 86_400_000;
const WEEK_MS = 7 * DAY_MS;
const ACTIVITY_WEEKS = 12;

/** UTC midnight of a date's calendar day. */
function utcDayFloor(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

/**
 * Buckets ISO timestamps into the trailing `weeks` 7-day windows ending today
 * (oldest bucket first). Null timestamps and out-of-window dates are ignored.
 * Pure and exported for tests and future charts.
 */
export function bucketByWeek(
  dates: readonly (string | null)[],
  now: Date,
  weeks = ACTIVITY_WEEKS,
): WeeklyCount[] {
  const end = utcDayFloor(now);
  const buckets: WeeklyCount[] = Array.from({ length: weeks }, (_, index) => ({
    weekStart: new Date(end - ((weeks - 1 - index) * 7 + 6) * DAY_MS).toISOString().slice(0, 10),
    count: 0,
  }));

  for (const iso of dates) {
    if (iso === null) {
      continue;
    }
    const index = Math.floor((end - utcDayFloor(new Date(iso))) / WEEK_MS);
    if (index >= 0 && index < weeks) {
      const bucket = buckets[weeks - 1 - index];
      if (bucket !== undefined) {
        bucket.count += 1;
      }
    }
  }
  return buckets;
}

type CountedTable = "prompts" | "user_images" | "user_videos" | "content_calendars";

async function countRows(table: CountedTable, userId: string): Promise<number> {
  const { count, error } = await supabase
    .from(table)
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);

  if (error) {
    throw toApiError(error);
  }
  return count ?? 0;
}

const RECENT_PROMPT_COLUMNS = "id, title, category, created_at";
const RECENT_PROMPT_LIMIT = 5;

async function fetchRecentPrompts(userId: string): Promise<RecentPrompt[]> {
  const { data, error } = await supabase
    .from("prompts")
    .select(RECENT_PROMPT_COLUMNS)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(RECENT_PROMPT_LIMIT);

  if (error) {
    throw toApiError(error);
  }
  return data;
}

async function fetchCreationDates(userId: string, sinceIso: string): Promise<(string | null)[]> {
  const { data, error } = await supabase
    .from("prompts")
    .select("created_at")
    .eq("user_id", userId)
    .gte("created_at", sinceIso);

  if (error) {
    throw toApiError(error);
  }
  return data.map((row) => row.created_at);
}

/**
 * Fetches the signed-in user's work overview (all queries in parallel).
 *
 * @param now - Injectable clock (defaults to the real one) so weekly
 * bucketing is deterministic in tests.
 * @throws {ApiError} On any PostgREST/network failure.
 */
export async function fetchWorkOverview(
  userId: string,
  now: Date = new Date(),
): Promise<WorkOverview> {
  const windowStartIso = new Date(
    utcDayFloor(now) - (ACTIVITY_WEEKS * 7 - 1) * DAY_MS,
  ).toISOString();

  const [savedPrompts, imagesCreated, videosCreated, contentCalendars, recentPrompts, dates] =
    await Promise.all([
      countRows("prompts", userId),
      countRows("user_images", userId),
      countRows("user_videos", userId),
      countRows("content_calendars", userId),
      fetchRecentPrompts(userId),
      fetchCreationDates(userId, windowStartIso),
    ]);

  return {
    savedPrompts,
    imagesCreated,
    videosCreated,
    contentCalendars,
    recentPrompts,
    promptsPerWeek: bucketByWeek(dates, now),
  };
}
