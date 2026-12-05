/**
 * @file Content Calendar pure constants and helpers (no I/O).
 * @layer feature:content-calendar (api)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Deterministic, side-effect-free building blocks: the week/angle vocabulary,
 * date-range math, and the offline fallback used when a single day's AI
 * generation fails so the weekly plan always comes back complete.
 */
import type { BusinessProject, CalendarDay, GeneratedCalendar } from "@/v2/features/content-calendar/types";

/** The seven weekdays a calendar covers, in order. */
export const WEEK_DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

/** A weekday name. */
export type WeekDay = (typeof WEEK_DAYS)[number];

/** The default content angle assigned to each weekday. */
export const CONTENT_ANGLE_LABELS: Record<WeekDay, string> = {
  Monday: "MOTIVATION & INSPIRATION",
  Tuesday: "EDUCATION & VALUE",
  Wednesday: "BEHIND-THE-SCENES & AUTHENTICITY",
  Thursday: "ENGAGEMENT & COMMUNITY",
  Friday: "ENTERTAINMENT & PERSONALITY",
  Saturday: "SOCIAL PROOF & RESULTS",
  Sunday: "PROMOTION & OFFERS",
};

/**
 * Returns a human-readable range for the current week (today + 6 days),
 * e.g. "Jan 5 - Jan 11, 2026".
 */
export function getCurrentWeekRange(): string {
  const today = new Date();
  const nextWeek = new Date(today);
  nextWeek.setDate(today.getDate() + 6);
  const start = today.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const end = nextWeek.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  return `${start} - ${end}`;
}

/** Turns a phrase into a compact hashtag, falling back when it is empty. */
export function toHashtag(value: string, fallback: string): string {
  const cleaned = value
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3)
    .join("");
  return `#${cleaned || fallback}`;
}

/**
 * Builds a deterministic, on-brand day of content used when the AI call for a
 * single day fails — keeping the weekly plan complete instead of dropping days.
 */
export function buildFallbackCalendarDay(
  project: BusinessProject,
  day: WeekDay,
  weeklyFocus: string,
): CalendarDay {
  const audience = project.targetAudience || "your audience";
  const offer = project.mainOffering || project.uniqueValue || project.businessName;
  const goal = project.primaryGoal || "take the next step";
  const focus = weeklyFocus.trim()
    ? `This week, focus on ${weeklyFocus.trim()}.`
    : `Start with one practical action tied to ${offer}.`;
  const hashtags = [
    toHashtag(project.industry || project.businessName, "BusinessGrowth"),
    toHashtag(project.mainOffering || project.uniqueValue || "Marketing", "MarketingTips"),
    "#ContentStrategy",
    "#SmallBusiness",
    "#GrowthMindset",
  ];

  return {
    day,
    angle: CONTENT_ANGLE_LABELS[day],
    visualConcept: `A clean, single-image visual showing ${offer} helping ${audience} move from planning to action`,
    caption: `Most ${audience} do not need more noise — they need one clear next step.\n\n${focus}\n\nIf ${goal} matters right now, choose the simplest move you can make today: clarify the problem, show the path, and invite people to act. Consistency beats complexity when the message is useful, specific, and easy to respond to.\n\nWhat is the one action your audience should take today? ${hashtags.join(" ")}`,
    engagementAngle: "Invite the audience to name one immediate action they can take today.",
    bestPostTime: "9:00 AM",
    hashtags,
  };
}

/** Maps a calendar's already-scheduled days to their Late post ids by weekday. */
export function getScheduledPostsMap(calendar: GeneratedCalendar | null): Map<string, string> {
  const map = new Map<string, string>();
  for (const day of calendar?.days ?? []) {
    if (day.scheduledPostId !== undefined && day.scheduledPostId !== "") {
      map.set(day.day, day.scheduledPostId);
    }
  }
  return map;
}

/** Parses a week range's start date, falling back to today at midnight. */
export function getWeekStartFromRange(weekRange?: string): Date {
  const fallback = new Date();
  fallback.setHours(0, 0, 0, 0);
  if (weekRange === undefined || weekRange === "") {
    return fallback;
  }

  const match = weekRange.match(/^([A-Za-z]+)\s+(\d{1,2})/);
  if (match === null) {
    return fallback;
  }

  const parsed = new Date(`${match[1] ?? ""} ${match[2] ?? ""}, ${String(fallback.getFullYear())}`);
  if (Number.isNaN(parsed.getTime())) {
    return fallback;
  }
  parsed.setHours(0, 0, 0, 0);
  return parsed;
}

/** Resolves a concrete ISO datetime for a weekday + "best post time" within a week range. */
export function getScheduledDateTime(
  weekRange: string,
  dayName: string,
  bestPostTime: string,
): string {
  const weekStart = getWeekStartFromRange(weekRange);
  const dayMap: Record<string, number> = {
    sunday: 0,
    monday: 1,
    tuesday: 2,
    wednesday: 3,
    thursday: 4,
    friday: 5,
    saturday: 6,
  };
  const targetDay = dayMap[dayName.toLowerCase()] ?? weekStart.getDay();
  const offset = (targetDay - weekStart.getDay() + 7) % 7;
  const date = new Date(weekStart);
  date.setDate(weekStart.getDate() + offset);

  const match = bestPostTime.match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?/i);
  if (match !== null) {
    let hours = Number(match[1]);
    const minutes = Number(match[2] ?? 0);
    const period = match[3]?.toUpperCase();
    if (period === "PM" && hours !== 12) {
      hours += 12;
    }
    if (period === "AM" && hours === 12) {
      hours = 0;
    }
    date.setHours(hours, minutes, 0, 0);
  }

  return date.toISOString();
}

/** The next queue slot: top of the next hour from `now`. */
export function getNextHourSlot(now: Date): string {
  const next = new Date(now);
  next.setHours(next.getHours() + 1, 0, 0, 0);
  return next.toISOString();
}

/** The social platforms the scheduler supports. */
export const SCHEDULE_PLATFORMS = [
  "instagram",
  "facebook",
  "twitter",
  "linkedin",
  "tiktok",
  "youtube",
  "threads",
  "pinterest",
  "reddit",
  "bluesky",
] as const;

/** Common IANA timezones offered in the scheduler. */
export const SCHEDULE_TIMEZONES = [
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Paris",
  "Asia/Tokyo",
  "Australia/Sydney",
  "UTC",
] as const;
