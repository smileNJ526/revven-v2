/**
 * @file Newsletter Generator service: CRUD over `newsletter_projects`, a
 *   knowledge-base read, and the `fetch-news-articles` / `generate-newsletter`
 *   edge functions — every failure normalized to {@link ApiError}.
 * @layer feature:newsletter-generator (api)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * The ONLY newsletter-generator module that touches `@/shared/supabase`. The
 * two edge functions report EVERY failure (bad input, rate limit, provider
 * outage) as a non-2xx status with a `{ error }` JSON body. `@supabase/
 * functions-js` collapses those into an error result with `data: null` and the
 * raw {@link Response} on `response`, so the human-readable reason must be read
 * from `response.json()` — otherwise the caller only sees the library's generic
 * "non-2xx status code" message.
 */
import { supabase } from "@/shared/supabase";
import type { Tables } from "@/shared/supabase";
import { ApiError, toApiError } from "@/v2/api/errors";

/** The tones the newsletter model accepts. */
export type NewsletterTone =
  | "Professional"
  | "Casual"
  | "Witty"
  | "Educational"
  | "Inspirational";

/** The date ranges offered when fetching news. */
export type NewsletterDateRange = "Today" | "Last 3 Days" | "Last Week" | "Last Month";

/** A saved newsletter project (camel-cased from the DB row). */
export interface NewsletterProject {
  /** Project id (DB primary key). */
  readonly id: string;
  /** Internal name for the project. */
  readonly projectName: string;
  /** Public-facing newsletter name (used in the draft). */
  readonly newsletterName: string;
  /** Industry / default search keyword(s). */
  readonly industry: string;
  /** Target audience description fed to the model. */
  readonly targetAudience: string;
  /** Editorial tone for the draft. */
  readonly tone: NewsletterTone;
  /** Default number of articles to pre-select. */
  readonly defaultArticles: number;
  /** Default news date range. */
  readonly defaultDateRange: NewsletterDateRange;
  /** Optional brand context to guide the model. */
  readonly brandContext?: string;
  /** Optional linked knowledge-base id. */
  readonly kbId?: string;
  /** ISO creation timestamp. */
  readonly createdAt: string;
  /** ISO last-updated timestamp. */
  readonly updatedAt: string;
}

/** The editable fields of a project (no server-managed id/timestamps). */
export type NewsletterProjectInput = Omit<
  NewsletterProject,
  "id" | "createdAt" | "updatedAt"
>;

/** A news article returned by the fetch-news edge function. */
export interface NewsArticle {
  /** Headline. */
  readonly title: string;
  /** Short summary. */
  readonly description: string;
  /** Canonical article URL. */
  readonly url: string;
  /** Source publication name. */
  readonly source: string;
  /** ISO publish timestamp. */
  readonly publishedAt: string;
  /** Optional lead image URL. */
  readonly image?: string;
}

/** A knowledge-base option for the project form. */
export interface KnowledgeBaseOption {
  /** Knowledge-base id. */
  readonly id: string;
  /** Human-readable name. */
  readonly name: string;
}

/** Brief for fetching news articles. */
export interface FetchNewsInput {
  /** Raw keyword query (built from custom keywords or the project industry). */
  readonly query: string;
  /** Date range determining how far back to search. */
  readonly dateRange: NewsletterDateRange;
}

/** Brief for generating a newsletter draft. */
export interface GenerateNewsletterInput {
  /** The articles selected by the user. */
  readonly articles: readonly NewsArticle[];
  /** The project whose voice/config drives the draft. */
  readonly project: NewsletterProject;
}

const FETCH_NEWS_FUNCTION = "fetch-news-articles";
const GENERATE_NEWSLETTER_FUNCTION = "generate-newsletter";
const PROJECTS_TABLE = "newsletter_projects";
const KNOWLEDGE_BASES_TABLE = "knowledge_bases";

type ProjectRow = Tables<"newsletter_projects">;

/** Success body of `fetch-news-articles`. */
interface FetchNewsResponse {
  readonly articles?: readonly NewsArticle[];
  readonly error?: string;
}

/** Success body of `generate-newsletter`. */
interface GenerateNewsletterResponse {
  readonly newsletter?: string;
}

/** Maps a DB row to a camel-cased {@link NewsletterProject}. */
function toProject(row: ProjectRow): NewsletterProject {
  return {
    id: row.id,
    projectName: row.project_name,
    newsletterName: row.newsletter_name,
    industry: row.industry,
    targetAudience: row.target_audience,
    tone: row.tone as NewsletterTone,
    defaultArticles: row.default_articles,
    defaultDateRange: row.default_date_range as NewsletterDateRange,
    brandContext: row.brand_context ?? undefined,
    kbId: row.kb_id ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Builds the DB insert/update payload from project input. */
function toRowPayload(input: NewsletterProjectInput): {
  project_name: string;
  newsletter_name: string;
  industry: string;
  target_audience: string;
  tone: string;
  default_articles: number;
  default_date_range: string;
  brand_context: string | null;
  kb_id: string | null;
} {
  return {
    project_name: input.projectName,
    newsletter_name: input.newsletterName,
    industry: input.industry,
    target_audience: input.targetAudience,
    tone: input.tone,
    default_articles: input.defaultArticles,
    default_date_range: input.defaultDateRange,
    brand_context: input.brandContext ?? null,
    kb_id: input.kbId ?? null,
  };
}

/** Pulls a non-empty string `error` field out of a parsed JSON body, if any. */
function extractErrorMessage(body: unknown): string | null {
  if (typeof body !== "object" || body === null || !("error" in body)) {
    return null;
  }
  const value = (body as { error: unknown }).error;
  return typeof value === "string" && value !== "" ? value : null;
}

/**
 * Normalizes a failed edge invocation into an {@link ApiError}. Reads the
 * `{ error }` reason out of the raw response body first (the only place the real
 * message lives), falling back to {@link toApiError} for network errors (no
 * response) or unreadable bodies.
 */
async function toEdgeFunctionError(
  error: unknown,
  response: Response | undefined,
  code: string,
): Promise<ApiError> {
  if (response !== undefined) {
    try {
      const body: unknown = await response.json();
      const message = extractErrorMessage(body);
      if (message !== null) {
        return new ApiError(message, code);
      }
    } catch {
      // Body missing or not JSON — fall through to the generic normalization.
    }
  }
  return toApiError(error);
}

/** Lists the current user's newsletter projects, newest first. */
export async function listProjects(): Promise<readonly NewsletterProject[]> {
  const { data, error } = (await supabase
    .from(PROJECTS_TABLE)
    .select("*")
    .order("updated_at", { ascending: false })) as {
    data: ProjectRow[] | null;
    error: unknown;
  };
  if (error !== null) {
    throw toApiError(error);
  }
  return (data ?? []).map(toProject);
}

/** Lists the current user's knowledge bases (id + name), newest first. */
export async function listKnowledgeBases(): Promise<readonly KnowledgeBaseOption[]> {
  const { data, error } = (await supabase
    .from(KNOWLEDGE_BASES_TABLE)
    .select("id, name")
    .order("created_at", { ascending: false })) as {
    data: { id: string; name: string }[] | null;
    error: unknown;
  };
  if (error !== null) {
    throw toApiError(error);
  }
  return (data ?? []).map((row) => ({ id: row.id, name: row.name }));
}

/** Creates a new project owned by the signed-in user; returns the saved row. */
export async function createProject(
  input: NewsletterProjectInput,
): Promise<NewsletterProject> {
  const { data: userData, error: userError } = (await supabase.auth.getUser()) as {
    data: { user: { id: string } | null };
    error: unknown;
  };
  if (userError !== null) {
    throw toApiError(userError);
  }
  const userId = userData.user?.id;
  if (typeof userId !== "string" || userId === "") {
    throw new ApiError("Please sign in to save projects.", "not_authenticated");
  }

  const { data, error } = (await supabase
    .from(PROJECTS_TABLE)
    .insert({ user_id: userId, ...toRowPayload(input) })
    .select()
    .single()) as { data: ProjectRow | null; error: unknown };
  if (error !== null) {
    throw toApiError(error);
  }
  if (data === null) {
    throw new ApiError("Project was not saved. Try again.", "empty_result");
  }
  return toProject(data);
}

/** Updates an existing project by id; returns the merged project. */
export async function updateProject(
  id: string,
  input: NewsletterProjectInput,
): Promise<NewsletterProject> {
  const { data, error } = (await supabase
    .from(PROJECTS_TABLE)
    .update(toRowPayload(input))
    .eq("id", id)
    .select()
    .single()) as { data: ProjectRow | null; error: unknown };
  if (error !== null) {
    throw toApiError(error);
  }
  if (data === null) {
    throw new ApiError("Project was not updated. Try again.", "empty_result");
  }
  return toProject(data);
}

/** Deletes a project by id. */
export async function deleteProject(id: string): Promise<void> {
  const { error } = await supabase.from(PROJECTS_TABLE).delete().eq("id", id);
  if (error !== null) {
    throw toApiError(error);
  }
}

/**
 * Fetches news articles for `input` via the `fetch-news-articles` edge function.
 * Throws {@link ApiError} on any failure. An empty result is returned as an
 * empty array (not an error) so the caller can prompt for different keywords.
 */
export async function fetchNews(input: FetchNewsInput): Promise<readonly NewsArticle[]> {
  const body = { query: input.query, fromDate: fromDateFor(input.dateRange) };

  const { data, error, response } = (await supabase.functions.invoke<FetchNewsResponse>(
    FETCH_NEWS_FUNCTION,
    { body },
  )) as { data: FetchNewsResponse | null; error: unknown; response?: Response };

  if (error !== null) {
    throw await toEdgeFunctionError(error, response, "fetch_news_error");
  }

  const articles = data?.articles;
  if (articles === undefined) {
    const message = data?.error;
    throw new ApiError(
      typeof message === "string" && message !== "" ? message : "Failed to fetch articles.",
      "fetch_news_error",
    );
  }
  return articles;
}

/**
 * Generates a newsletter draft for `input` via the `generate-newsletter` edge
 * function. Throws {@link ApiError} on any failure (edge error, empty result).
 */
export async function generateNewsletter(input: GenerateNewsletterInput): Promise<string> {
  const body = {
    articles: input.articles,
    project: {
      newsletterName: input.project.newsletterName,
      industry: input.project.industry,
      targetAudience: input.project.targetAudience,
      tone: input.project.tone,
      brandContext: input.project.brandContext,
      kbId: input.project.kbId,
    },
  };

  const { data, error, response } = (await supabase.functions.invoke<GenerateNewsletterResponse>(
    GENERATE_NEWSLETTER_FUNCTION,
    { body },
  )) as { data: GenerateNewsletterResponse | null; error: unknown; response?: Response };

  if (error !== null) {
    throw await toEdgeFunctionError(error, response, "generate_newsletter_error");
  }

  const newsletter = data?.newsletter;
  if (typeof newsletter !== "string" || newsletter === "") {
    throw new ApiError("No newsletter was returned. Try again.", "empty_result");
  }
  return newsletter;
}

/** Converts a date range to the `YYYY-MM-DD` `fromDate` the edge expects. */
export function fromDateFor(dateRange: NewsletterDateRange, now: Date = currentDate()): string {
  const days = DATE_RANGE_DAYS[dateRange];
  const from = new Date(now);
  from.setDate(from.getDate() - days);
  const iso = from.toISOString().split("T")[0];
  return iso ?? "";
}

const DATE_RANGE_DAYS: Record<NewsletterDateRange, number> = {
  Today: 0,
  "Last 3 Days": 3,
  "Last Week": 7,
  "Last Month": 30,
};

/** Wraps `new Date()` so tests can inject a fixed clock via {@link fromDateFor}. */
function currentDate(): Date {
  return new Date();
}
