/**
 * @file Tests (overview): work-overview service — counts, weekly buckets, recents.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the `@/shared/supabase` facade. Count queries
 * (`select("id", { count: "exact", head: true })`) are distinguished by the
 * `head` option; the two row queries by their chain (gte = weekly window,
 * order+limit = recents).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import { bucketByWeek, fetchWorkOverview, type RecentPrompt } from "@/v2/features/overview/api";

interface QueryError {
  message: string;
  code: string;
}

const db = vi.hoisted(() => ({
  counts: {} as Record<string, number | null>,
  recent: [] as RecentPrompt[],
  createdDates: [] as { created_at: string | null }[],
  error: null as QueryError | null,
}));

vi.mock("@/shared/supabase", () => ({
  supabase: {
    from: (table: string) => ({
      select: (_columns: string, options?: { count?: string; head?: boolean }) => {
        if (options?.head === true) {
          return {
            eq: () => Promise.resolve({ count: db.counts[table] ?? 0, error: db.error }),
          };
        }
        return {
          eq: () => ({
            gte: () => Promise.resolve({ data: db.createdDates, error: db.error }),
            order: () => ({
              limit: () => Promise.resolve({ data: db.recent, error: db.error }),
            }),
          }),
        };
      },
    }),
  },
}));

const NOW = new Date("2026-07-17T12:00:00Z");

describe("bucketByWeek", () => {
  it("buckets dates into 12 week windows, oldest first", () => {
    const weeks = bucketByWeek(
      ["2026-07-17T08:00:00Z", "2026-07-10T08:00:00Z", "2026-07-17T23:00:00Z", null],
      NOW,
    );

    expect(weeks).toHaveLength(12);
    expect(weeks[11]).toEqual({ weekStart: "2026-07-11", count: 2 });
    expect(weeks[10]).toEqual({ weekStart: "2026-07-04", count: 1 });
    expect(weeks[0]?.weekStart).toBe("2026-04-25");
  });

  it("ignores dates outside the window and null timestamps", () => {
    const weeks = bucketByWeek(["2026-04-24T00:00:00Z", "2025-01-01T00:00:00Z", null], NOW);

    expect(weeks.every((week) => week.count === 0)).toBe(true);
  });
});

describe("fetchWorkOverview", () => {
  beforeEach(() => {
    db.counts = { prompts: 3, user_images: 7, user_videos: 2, content_calendars: 4 };
    db.recent = [
      { id: "p1", title: "Launch email", category: "Marketing", created_at: "2026-07-01T00:00:00Z" },
    ];
    db.createdDates = [{ created_at: "2026-07-17T08:00:00Z" }, { created_at: null }];
    db.error = null;
  });

  it("aggregates counts, weekly buckets, and recent prompts", async () => {
    const overview = await fetchWorkOverview("user-1", NOW);

    expect(overview).toEqual(
      expect.objectContaining({
        savedPrompts: 3,
        imagesCreated: 7,
        videosCreated: 2,
        contentCalendars: 4,
        recentPrompts: db.recent,
      }),
    );
    expect(overview.promptsPerWeek).toHaveLength(12);
    expect(overview.promptsPerWeek[11]).toEqual({ weekStart: "2026-07-11", count: 1 });
  });

  it("treats missing counts as zero", async () => {
    db.counts = { prompts: null, user_images: null, user_videos: null, content_calendars: null };
    db.recent = [];
    db.createdDates = [];

    const overview = await fetchWorkOverview("user-1", NOW);
    expect(overview.savedPrompts).toBe(0);
    expect(overview.imagesCreated).toBe(0);
    expect(overview.recentPrompts).toEqual([]);
    expect(overview.promptsPerWeek.every((week) => week.count === 0)).toBe(true);
  });

  it("throws a normalized ApiError when a query fails", async () => {
    db.error = { message: "permission denied", code: "42501" };

    await expect(fetchWorkOverview("user-1", NOW)).rejects.toBeInstanceOf(ApiError);
    await expect(fetchWorkOverview("user-1", NOW)).rejects.toMatchObject({ code: "42501" });
  });
});
