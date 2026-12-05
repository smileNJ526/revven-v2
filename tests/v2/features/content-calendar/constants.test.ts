/**
 * @file Tests (content-calendar): the pure constants + helpers — date math,
 *   hashtag building, the offline fallback day, and scheduling helpers.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * These are deterministic and side-effect-free, so they need no mocks.
 */
import { describe, expect, it } from "vitest";
import {
  buildFallbackCalendarDay,
  CONTENT_ANGLE_LABELS,
  getCurrentWeekRange,
  getNextHourSlot,
  getScheduledDateTime,
  getScheduledPostsMap,
  getWeekStartFromRange,
  SCHEDULE_PLATFORMS,
  SCHEDULE_TIMEZONES,
  toHashtag,
  WEEK_DAYS,
} from "@/v2/features/content-calendar/constants";
import type { BusinessProject, GeneratedCalendar } from "@/v2/features/content-calendar/types";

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

describe("content-calendar constants", () => {
  it("has seven ordered weekdays each with an angle label", () => {
    expect(WEEK_DAYS).toHaveLength(7);
    for (const day of WEEK_DAYS) {
      expect(CONTENT_ANGLE_LABELS[day]).toBeTruthy();
    }
  });

  it("exposes platform and timezone vocabularies", () => {
    expect(SCHEDULE_PLATFORMS).toContain("instagram");
    expect(SCHEDULE_TIMEZONES).toContain("UTC");
  });

  describe("toHashtag", () => {
    it("compacts words into a hashtag", () => {
      expect(toHashtag("Small Business Growth", "Fallback")).toBe("#SmallBusinessGrowth");
    });

    it("falls back when the value has no usable words", () => {
      expect(toHashtag("!!! ???", "Fallback")).toBe("#Fallback");
    });
  });

  describe("getCurrentWeekRange", () => {
    it("returns a dash-separated range with a year", () => {
      const range = getCurrentWeekRange();
      expect(range).toContain(" - ");
      expect(range).toMatch(/\d{4}/);
    });
  });

  describe("buildFallbackCalendarDay", () => {
    it("builds a complete on-brand day with hashtags", () => {
      const day = buildFallbackCalendarDay(project, "Monday", "summer sale");
      expect(day.day).toBe("Monday");
      expect(day.angle).toBe(CONTENT_ANGLE_LABELS.Monday);
      expect(day.caption).toContain("summer sale");
      expect(day.hashtags?.length ?? 0).toBeGreaterThan(0);
      expect(day.bestPostTime).toBeTruthy();
    });

    it("uses a default focus when none is given", () => {
      const day = buildFallbackCalendarDay(project, "Friday", "");
      expect(day.caption).toContain("analytics");
    });
  });

  describe("getScheduledPostsMap", () => {
    it("maps scheduled days to their post ids", () => {
      const calendar: GeneratedCalendar = {
        businessName: "Acme",
        weekRange: "Jan 1 - Jan 7, 2026",
        days: [
          { day: "Monday", angle: "a", visualConcept: "v", caption: "c", engagementAngle: "e", bestPostTime: "9AM", scheduledPostId: "post-1" },
          { day: "Tuesday", angle: "a", visualConcept: "v", caption: "c", engagementAngle: "e", bestPostTime: "9AM" },
        ],
        strategyNotes: { contentMix: "", keyThemes: "", conversionPath: "" },
      };
      const map = getScheduledPostsMap(calendar);
      expect(map.get("Monday")).toBe("post-1");
      expect(map.has("Tuesday")).toBe(false);
    });

    it("returns an empty map for null", () => {
      expect(getScheduledPostsMap(null).size).toBe(0);
    });
  });

  describe("getWeekStartFromRange", () => {
    it("parses the start date of a range", () => {
      const start = getWeekStartFromRange("Mar 3 - Mar 9, 2026");
      expect(start.getMonth()).toBe(2);
      expect(start.getDate()).toBe(3);
    });

    it("falls back to today for an unparseable range", () => {
      const start = getWeekStartFromRange("not a date");
      expect(start.getHours()).toBe(0);
    });

    it("falls back to today for an empty range", () => {
      expect(getWeekStartFromRange("").getHours()).toBe(0);
    });
  });

  describe("getScheduledDateTime", () => {
    it("resolves a weekday + PM time into an ISO string", () => {
      const iso = getScheduledDateTime("Mar 2 - Mar 8, 2026", "Wednesday", "2:30 PM");
      const date = new Date(iso);
      expect(date.getHours()).toBe(14);
      expect(date.getMinutes()).toBe(30);
    });

    it("handles 12 AM as midnight", () => {
      const iso = getScheduledDateTime("Mar 2 - Mar 8, 2026", "Monday", "12 AM");
      expect(new Date(iso).getHours()).toBe(0);
    });
  });

  describe("getNextHourSlot", () => {
    it("returns the top of the next hour", () => {
      const slot = getNextHourSlot(new Date("2026-03-02T10:37:00.000Z"));
      const date = new Date(slot);
      expect(date.getMinutes()).toBe(0);
      expect(date.getSeconds()).toBe(0);
    });
  });
});
