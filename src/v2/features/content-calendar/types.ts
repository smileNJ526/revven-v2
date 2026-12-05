/**
 * @file Content Calendar domain types shared across the feature slice.
 * @layer feature:content-calendar (api)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Pure type declarations — the vocabulary the service, hooks, components, and
 * page all speak. DB rows are mapped to these camelCase domain shapes in
 * `api.ts`; the raw `content_calendar_projects` / `content_calendars` row shapes
 * never leak past the service.
 */

/** Which generation flow the user picked. */
export type GenerationMode = "week" | "single";

/** A business profile that content calendars are generated for. */
export interface BusinessProject {
  /** Row primary key. */
  readonly id: string;
  /** User-facing project label. */
  readonly projectName: string;
  /** Business/brand name. */
  readonly businessName: string;
  /** Industry/niche. */
  readonly industry: string;
  /** Who the content is aimed at. */
  readonly targetAudience: string;
  /** The core product/service offered. */
  readonly mainOffering: string;
  /** What sets the business apart. */
  readonly uniqueValue: string;
  /** Brand-voice preset (e.g. "Professional"). */
  readonly brandVoice: string;
  /** Primary content goal (e.g. "Awareness"). */
  readonly primaryGoal: string;
  /** Optional free-text custom training material. */
  readonly knowledgeBase?: string;
  /** Target social platform. */
  readonly platform: string;
  /** ISO creation timestamp. */
  readonly createdAt: string;
  /** ISO update timestamp. */
  readonly updatedAt: string;
  /** The Late scheduling profile id, once scheduling is enabled. */
  readonly lateProfileId?: string;
  /** Whether generated calendars auto-schedule. */
  readonly autoScheduleEnabled?: boolean;
  /** Whether scheduling uses the smart queue. */
  readonly useQueue?: boolean;
  /** The linked knowledge-base / brand-voice id (a `knowledge_bases` id). */
  readonly brandVoiceId?: string;
}

/** The editable fields captured by the project form. */
export interface ProjectInput {
  /** User-facing project label. */
  readonly projectName: string;
  /** Business/brand name. */
  readonly businessName: string;
  /** Industry/niche. */
  readonly industry: string;
  /** Who the content is aimed at. */
  readonly targetAudience: string;
  /** The core product/service offered. */
  readonly mainOffering: string;
  /** What sets the business apart. */
  readonly uniqueValue: string;
  /** Brand-voice preset. */
  readonly brandVoice: string;
  /** Primary content goal. */
  readonly primaryGoal: string;
  /** Target social platform. */
  readonly platform: string;
  /** Optional free-text custom training material. */
  readonly knowledgeBase: string;
  /** The linked knowledge-base id ("" when none). */
  readonly brandVoiceId: string;
  /** Whether the user asked to enable Late scheduling. */
  readonly lateEnabled: boolean;
  /** Existing Late profile id ("" when none yet). */
  readonly lateProfileId: string;
  /** Whether generated calendars auto-schedule. */
  readonly autoScheduleEnabled: boolean;
  /** Whether scheduling uses the smart queue. */
  readonly useQueue: boolean;
}

/** A single generated day of content. */
export interface CalendarDay {
  /** Weekday name (e.g. "Monday"). */
  readonly day: string;
  /** The content angle/theme for the day. */
  readonly angle: string;
  /** Description of the suggested visual. */
  readonly visualConcept: string;
  /** The post caption. */
  readonly caption: string;
  /** Suggested engagement prompt. */
  readonly engagementAngle: string;
  /** Recommended posting time. */
  readonly bestPostTime: string;
  /** Optional viral hashtags. */
  readonly hashtags?: readonly string[];
  /** Optional news-jacking angle. */
  readonly newsAngle?: string;
  /** Generated image URL, once created. */
  readonly imageUrl?: string;
  /** Late post id, once scheduled. */
  readonly scheduledPostId?: string;
}

/** High-level strategy summary attached to a generated calendar. */
export interface StrategyNotes {
  /** The mix of content types across the week. */
  readonly contentMix: string;
  /** The week's key themes. */
  readonly keyThemes: string;
  /** How the week moves the audience toward the goal. */
  readonly conversionPath: string;
}

/** A generated weekly (or single-post) calendar. */
export interface GeneratedCalendar {
  /** The business the calendar is for. */
  readonly businessName: string;
  /** Human-readable week range. */
  readonly weekRange: string;
  /** The generated days. */
  readonly days: readonly CalendarDay[];
  /** Strategy notes for the week. */
  readonly strategyNotes: StrategyNotes;
}

/** A persisted calendar row, mapped to the domain shape. */
export interface SavedCalendar {
  /** Row primary key. */
  readonly id: string;
  /** The owning project's id. */
  readonly projectId: string;
  /** The project label at save time. */
  readonly projectName: string;
  /** The business name at save time. */
  readonly businessName: string;
  /** The week range at save time. */
  readonly weekRange: string;
  /** The stored calendar payload. */
  readonly calendar: GeneratedCalendar;
  /** ISO creation timestamp. */
  readonly createdAt: string;
}

/** A news article fetched for news-jacking. */
export interface NewsArticle {
  /** Headline. */
  readonly title: string;
  /** Short description/summary. */
  readonly description: string;
  /** Canonical article URL (used as the selection key). */
  readonly url: string;
  /** Publisher/source name. */
  readonly source: string;
  /** ISO publish date. */
  readonly publishedAt: string;
  /** Optional thumbnail image URL. */
  readonly image?: string;
}

/** A knowledge base / brand voice the project can link to. */
export interface BrandVoiceOption {
  /** `knowledge_bases` id. */
  readonly id: string;
  /** Display name. */
  readonly name: string;
  /** The underlying brand-voice id, or null for a document KB. */
  readonly brandVoiceId: string | null;
  /** Whether this is a structured brand voice or a document KB. */
  readonly type: "brand_voice" | "knowledge_base";
}

/** Structured brand-voice context grouped by interview module. */
export interface BrandVoiceData {
  /** Product/offer details block. */
  readonly productDetails: string;
  /** Audience intelligence block. */
  readonly audienceInsights: string;
  /** Story & credibility block. */
  readonly storyCredibility: string;
  /** Proof & results block. */
  readonly proofResults: string;
  /** Copywriting style block. */
  readonly stylePreferences: string;
  /** Competitive positioning block. */
  readonly positioning: string;
}

/** A social account connected through the Late service. */
export interface ConnectedAccount {
  /** Platform key (e.g. "instagram"). */
  readonly platform: string;
  /** Late account id. */
  readonly accountId: string;
  /** Account handle. */
  readonly username: string;
  /** Whether the account is active. */
  readonly isActive: boolean;
}

/** Which platform/account a post targets. */
export interface PostPlatform {
  /** Platform key. */
  readonly platform: string;
  /** Late account id. */
  readonly accountId: string;
}

/** The payload to schedule (or publish) a post. */
export interface SchedulePostInput {
  /** The post caption. */
  readonly caption: string;
  /** ISO scheduled time. */
  readonly scheduledTime: string;
  /** IANA timezone. */
  readonly timezone: string;
  /** Target platforms/accounts. */
  readonly platforms: readonly PostPlatform[];
  /** Optional media URLs. */
  readonly mediaUrls?: readonly string[];
  /** Publish immediately instead of scheduling. */
  readonly publishNow?: boolean;
  /** Optional subreddit (Reddit only). */
  readonly subreddit?: string;
}

/** A scheduled post as returned by the Late service. */
export interface ScheduledPost {
  /** Late post id. */
  readonly id: string;
  /** Post content. */
  readonly content: string;
  /** ISO scheduled time. */
  readonly scheduledFor: string;
  /** Post status (e.g. "scheduled", "draft"). */
  readonly status: string;
  /** Target platforms. */
  readonly platforms: readonly PostPlatform[];
  /** Optional attached media URLs. */
  readonly mediaUrls?: readonly string[];
}
