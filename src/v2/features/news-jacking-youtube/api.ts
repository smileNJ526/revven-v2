/**
 * @file News-Jacking YouTube service: fetches news, generates YouTube scripts,
 *   and persists projects, normalizing every failure to {@link ApiError}.
 * @layer feature:news-jacking-youtube (api)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * The ONLY news-jacking module that touches `@/shared/supabase`. The
 * `fetch-news-articles` and `generate-youtube-script` edge functions report
 * EVERY failure as a non-2xx status with a `{ error }` JSON body.
 * `@supabase/functions-js` collapses those into an error result with
 * `data: null` and the raw {@link Response} on `response`, so the human-readable
 * reason must be read from `response.json()` — otherwise the caller only sees
 * the library's generic "non-2xx status code" message.
 */
import { supabase, type Tables } from "@/shared/supabase";
import { ApiError, toApiError } from "@/v2/api/errors";

/** A YouTube script format the generator supports. */
export type ScriptType = "shorts" | "long_form" | "live";

/** A trending news article returned by the news search. */
export interface NewsArticle {
  /** Headline of the article. */
  readonly title: string;
  /** Canonical URL of the article. */
  readonly url: string;
  /** Publisher/source name. */
  readonly source: string;
  /** Short summary/description, if available. */
  readonly description?: string;
  /** ISO publish date, if available. */
  readonly publishedAt?: string;
}

/** Brief for a news search request. */
export interface NewsSearchInput {
  /** Keyword query (falls back to the project niche when empty). */
  readonly query: string;
  /** Lower bound for article publish dates (YYYY-MM-DD). */
  readonly fromDate: string;
}

/** A news-jacking project row the v2 UI consumes. */
export type YouTubeScriptProject = Pick<
  Tables<"youtube_script_projects">,
  | "id"
  | "project_name"
  | "niche"
  | "brand_voice_id"
  | "news_article_title"
  | "news_article_url"
  | "news_article_summary"
  | "news_source"
  | "news_published_at"
  | "script_type"
  | "angle"
  | "target_duration"
  | "generated_script"
  | "generated_hooks"
  | "thumbnail_ideas"
  | "seo_tags"
  | "created_at"
  | "updated_at"
>;

/** A brand voice available to attach to a project. */
export type BrandVoiceOption = Pick<
  Tables<"brand_voices">,
  "id" | "name" | "completion_percentage"
>;

/** Fields required to create a project. */
export interface CreateProjectInput {
  /** Owning user id. */
  readonly userId: string;
  /** Human-friendly project name. */
  readonly projectName: string;
  /** Niche/topic used to find relevant news. */
  readonly niche: string;
  /** Optional brand voice id to write scripts in. */
  readonly brandVoiceId: string | null;
}

/** Fields required to generate a script. */
export interface GenerateScriptInput {
  /** The selected news article to jack. */
  readonly newsArticle: NewsArticle;
  /** Target script format. */
  readonly scriptType: ScriptType;
  /** Project niche the script must connect to. */
  readonly niche: string;
  /** Optional unique angle for the script. */
  readonly angle: string | null;
  /** Target duration (only meaningful for long-form). */
  readonly targetDuration: string;
  /** Optional brand voice id. */
  readonly brandVoiceId: string | null;
  /** Project id whose row receives the generated script. */
  readonly projectId: string;
}

/** A generated YouTube script with its supporting assets. */
export interface GeneratedScript {
  /** The full script text. */
  readonly script: string;
  /** Alternative hook lines. */
  readonly hooks: readonly string[];
  /** Thumbnail concept ideas. */
  readonly thumbnails: readonly string[];
  /** Suggested SEO tags. */
  readonly tags: readonly string[];
}

const FETCH_NEWS_FUNCTION = "fetch-news-articles";
const GENERATE_SCRIPT_FUNCTION = "generate-youtube-script";
const PROJECTS_TABLE = "youtube_script_projects";
const BRAND_VOICES_TABLE = "brand_voices";

const PROJECT_COLUMNS =
  "id, project_name, niche, brand_voice_id, news_article_title, news_article_url, news_article_summary, news_source, news_published_at, script_type, angle, target_duration, generated_script, generated_hooks, thumbnail_ideas, seo_tags, created_at, updated_at";

/** Success body of the `fetch-news-articles` edge function. */
interface FetchNewsResponse {
  readonly articles?: readonly NewsArticle[];
}

/** Success body of the `generate-youtube-script` edge function. */
interface GenerateScriptResponse {
  readonly script?: string;
  readonly hooks?: readonly string[];
  readonly thumbnails?: readonly string[];
  readonly tags?: readonly string[];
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

function normalizeStrings(value: readonly string[] | undefined): readonly string[] {
  return Array.isArray(value) ? value.filter((item) => typeof item === "string") : [];
}

/**
 * Searches for trending news via the `fetch-news-articles` edge function.
 * Throws {@link ApiError} on any failure (edge error, empty/missing result).
 */
export async function searchNews(input: NewsSearchInput): Promise<readonly NewsArticle[]> {
  const body: Record<string, unknown> = {
    query: input.query,
    fromDate: input.fromDate,
  };

  // `@supabase/functions-js` types the failure branch's `error` as `any`, which
  // trips no-unsafe-assignment on destructure. Narrow the response to a clean
  // shape so downstream handling stays fully type-safe.
  const { data, error, response } = (await supabase.functions.invoke<FetchNewsResponse>(
    FETCH_NEWS_FUNCTION,
    { body },
  )) as { data: FetchNewsResponse | null; error: unknown; response?: Response };

  if (error !== null) {
    throw await toEdgeFunctionError(error, response, "fetch_news_error");
  }

  const articles: readonly NewsArticle[] = data?.articles ?? [];
  if (articles.length === 0) {
    throw new ApiError("No articles found. Try different keywords or a longer date range.", "empty_result");
  }
  return articles;
}

/**
 * Generates a YouTube script via the `generate-youtube-script` edge function
 * and persists it onto the project row. Throws {@link ApiError} on any failure.
 */
export async function generateScript(input: GenerateScriptInput): Promise<GeneratedScript> {
  const body: Record<string, unknown> = {
    newsArticle: input.newsArticle,
    scriptType: input.scriptType,
    niche: input.niche,
    angle: input.angle ?? undefined,
    targetDuration: input.scriptType === "long_form" ? input.targetDuration : undefined,
    brandVoiceId: input.brandVoiceId ?? undefined,
  };

  const { data, error, response } = (await supabase.functions.invoke<GenerateScriptResponse>(
    GENERATE_SCRIPT_FUNCTION,
    { body },
  )) as { data: GenerateScriptResponse | null; error: unknown; response?: Response };

  if (error !== null) {
    throw await toEdgeFunctionError(error, response, "generate_script_error");
  }

  const script = data?.script;
  if (data === null || typeof script !== "string" || script === "") {
    throw new ApiError("No script was returned. Try again.", "empty_result");
  }

  const result: GeneratedScript = {
    script,
    hooks: normalizeStrings(data.hooks),
    thumbnails: normalizeStrings(data.thumbnails),
    tags: normalizeStrings(data.tags),
  };

  const { error: updateError } = await supabase
    .from(PROJECTS_TABLE)
    .update({
      news_article_title: input.newsArticle.title,
      news_article_url: input.newsArticle.url,
      news_article_summary: input.newsArticle.description ?? null,
      news_source: input.newsArticle.source,
      news_published_at: input.newsArticle.publishedAt ?? null,
      script_type: input.scriptType,
      angle: input.angle,
      target_duration: input.targetDuration,
      generated_script: result.script,
      generated_hooks: [...result.hooks],
      thumbnail_ideas: [...result.thumbnails],
      seo_tags: [...result.tags],
    })
    .eq("id", input.projectId);

  if (updateError) {
    throw toApiError(updateError);
  }

  return result;
}

/**
 * Fetches the signed-in user's news-jacking projects, newest first.
 * @throws {ApiError} On any PostgREST/network failure.
 */
export async function fetchProjects(userId: string): Promise<readonly YouTubeScriptProject[]> {
  const { data, error } = await supabase
    .from(PROJECTS_TABLE)
    .select(PROJECT_COLUMNS)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    throw toApiError(error);
  }
  return data;
}

/**
 * Fetches the signed-in user's brand voices for the project picker.
 * @throws {ApiError} On any PostgREST/network failure.
 */
export async function fetchBrandVoices(userId: string): Promise<readonly BrandVoiceOption[]> {
  const { data, error } = await supabase
    .from(BRAND_VOICES_TABLE)
    .select("id, name, completion_percentage")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    throw toApiError(error);
  }
  return data;
}

/**
 * Creates a new news-jacking project and returns the inserted row.
 * @throws {ApiError} On any PostgREST/network failure.
 */
export async function createProject(input: CreateProjectInput): Promise<YouTubeScriptProject> {
  const { data, error } = await supabase
    .from(PROJECTS_TABLE)
    .insert({
      user_id: input.userId,
      project_name: input.projectName,
      niche: input.niche,
      brand_voice_id: input.brandVoiceId,
      script_type: "shorts",
    })
    .select(PROJECT_COLUMNS)
    .single();

  if (error) {
    throw toApiError(error);
  }
  return data;
}
