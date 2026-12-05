/**
 * @file Ebook Generator service: wraps the seven ebook edge functions, the
 *   `ebook_projects` table, the `knowledge_bases` read, and the `ebook-images`
 *   storage bucket, normalizing every failure to {@link ApiError}.
 * @layer feature:ebook-generator (api)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * The ONLY ebook-generator module that touches `@/shared/supabase` (and the raw
 * edge-function URL for streaming). The JSON edge functions
 * (`generate-ebook-title`, `generate-book-cover`, `generate-table-of-contents`,
 * `search-knowledge-base`, `translate-ebook`) report EVERY failure as a non-2xx
 * status with an `{ error }` body; `@supabase/functions-js` collapses those into
 * `data: null` and the raw {@link Response}, so the human-readable reason is read
 * from `response.json()`. The binary exports and the SSE chapter stream are
 * called with raw `fetch` (a session token from {@link getFunctionAuthHeaders});
 * their non-2xx `{ error }` bodies are surfaced the same way.
 */
import { supabase, type Json, type Tables, type TablesInsert, type TablesUpdate } from "@/shared/supabase";
import { getFunctionAuthHeaders } from "@/shared/function-auth";
import { ApiError, toApiError } from "@/v2/api/errors";
import type { EbookStep, ExportFormat } from "./constants";

/** One entry in a generated/edited table of contents. */
export interface TocEntry {
  /** 1-based chapter number. */
  readonly chapterNumber: number;
  /** Chapter title. */
  readonly title: string;
  /** 2–3 sentence description of the chapter. */
  readonly description: string;
  /** Bullet key points the chapter should cover. */
  readonly keyPoints: readonly string[];
}

/** A fully written chapter. */
export interface ChapterContent {
  /** 1-based chapter number (matches its {@link TocEntry}). */
  readonly chapterNumber: number;
  /** Chapter title. */
  readonly title: string;
  /** The chapter body (Markdown). */
  readonly content: string;
}

/** A single AI-suggested title with its rationale. */
export interface TitleSuggestion {
  /** The suggested title. */
  readonly title: string;
  /** Why this title works. */
  readonly rationale: string;
}

/** A knowledge base the user can ground chapters against. */
export interface KnowledgeBaseOption {
  /** Row id. */
  readonly id: string;
  /** Display name. */
  readonly name: string;
  /** Accent color (hex). */
  readonly color: string;
}

/**
 * A working ebook project. Persisted columns map to `ebook_projects`; the
 * transient brief fields (`language`, `numChapters`, `kbId`) drive generation
 * only and are intentionally NOT stored (the schema has no columns for them),
 * so they reset to defaults when a project is resumed by link.
 */
export interface EbookDraft {
  /** Row id once saved, else null (a fresh, unsaved draft). */
  readonly id: string | null;
  /** Book title (empty until chosen on the title step). */
  readonly title: string;
  /** Author display name. */
  readonly authorName: string;
  /** What the book is about. */
  readonly topic: string;
  /** Who the book is for. */
  readonly targetAudience: string;
  /** Writing tone (see TONE_OPTIONS). */
  readonly tone: string;
  /** Authoring language (transient — not persisted). */
  readonly language: string;
  /** Desired chapter count (transient — not persisted). */
  readonly numChapters: number;
  /** Selected knowledge base id, or null (transient — not persisted). */
  readonly kbId: string | null;
  /** Whether a call-to-action is appended to the book. */
  readonly ctaEnabled: boolean;
  /** CTA copy. */
  readonly ctaText: string;
  /** CTA destination URL. */
  readonly ctaUrl: string;
  /** Generated cover image URL, or null. */
  readonly bookCoverUrl: string | null;
  /** The (editable) table of contents. */
  readonly tableOfContents: readonly TocEntry[];
  /** The (editable) written chapters. */
  readonly chapters: readonly ChapterContent[];
  /** Wizard step to resume at. */
  readonly currentStep: EbookStep;
  /** Lifecycle status ("draft" | "generating" | "completed"). */
  readonly status: string;
  /** Public share slug, or null when unpublished. */
  readonly shareSlug: string | null;
  /** Whether readers may download the shared book. */
  readonly allowDownload: boolean;
  /** Whether the book is listed in the community. */
  readonly isPublic: boolean;
  /** Last-updated ISO timestamp, or null. */
  readonly updatedAt: string | null;
}

/** A lightweight project row for the recent-projects list. */
export interface EbookSummary {
  /** Row id. */
  readonly id: string;
  /** Book title. */
  readonly title: string;
  /** Cover image URL, or null. */
  readonly bookCoverUrl: string | null;
  /** Lifecycle status. */
  readonly status: string;
  /** Number of written chapters. */
  readonly chapterCount: number;
  /** Last-updated ISO timestamp, or null. */
  readonly updatedAt: string | null;
}

const EBOOK_PROJECTS_TABLE = "ebook_projects";
const KNOWLEDGE_BASES_TABLE = "knowledge_bases";
const EBOOK_IMAGES_BUCKET = "ebook-images";
const GENERATE_TITLE_FUNCTION = "generate-ebook-title";
const GENERATE_COVER_FUNCTION = "generate-book-cover";
const GENERATE_TOC_FUNCTION = "generate-table-of-contents";
const SEARCH_KB_FUNCTION = "search-knowledge-base";

/** Code used when the cover model declines a request on content-policy grounds. */
export const CONTENT_POLICY_CODE = "content_policy";

type EbookRow = Tables<"ebook_projects">;

/** Pulls a non-empty string `error` field out of a parsed JSON body, if any. */
function extractErrorMessage(body: unknown): string | null {
  if (typeof body !== "object" || body === null || !("error" in body)) {
    return null;
  }
  const value = (body as { error: unknown }).error;
  return typeof value === "string" && value !== "" ? value : null;
}

/**
 * Normalizes a failed edge invocation into an {@link ApiError} by reading the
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

/** Reads `VITE_SUPABASE_URL` for the raw-fetch (streaming/binary) endpoints. */
function functionsBaseUrl(): string {
  const url: unknown = import.meta.env.VITE_SUPABASE_URL;
  if (typeof url !== "string" || url === "") {
    throw new ApiError("The ebook service is not configured.", "config_error");
  }
  return `${url}/functions/v1`;
}

/** Narrows unknown JSON into a {@link TocEntry} array (drops malformed rows). */
function toTocEntries(raw: unknown): TocEntry[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const entries: TocEntry[] = [];
  for (const item of raw as unknown[]) {
    if (typeof item !== "object" || item === null) {
      continue;
    }
    const record = item as Record<string, unknown>;
    const keyPointsRaw = record.keyPoints;
    entries.push({
      chapterNumber: typeof record.chapterNumber === "number" ? record.chapterNumber : entries.length + 1,
      title: typeof record.title === "string" ? record.title : "",
      description: typeof record.description === "string" ? record.description : "",
      keyPoints: Array.isArray(keyPointsRaw)
        ? (keyPointsRaw as unknown[]).filter((p): p is string => typeof p === "string")
        : [],
    });
  }
  return entries;
}

/** Narrows unknown JSON into a {@link ChapterContent} array. */
function toChapters(raw: unknown): ChapterContent[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const chapters: ChapterContent[] = [];
  for (const item of raw as unknown[]) {
    if (typeof item !== "object" || item === null) {
      continue;
    }
    const record = item as Record<string, unknown>;
    chapters.push({
      chapterNumber: typeof record.chapterNumber === "number" ? record.chapterNumber : chapters.length + 1,
      title: typeof record.title === "string" ? record.title : "",
      content: typeof record.content === "string" ? record.content : "",
    });
  }
  return chapters;
}

/** Coerces a persisted `current_step` into a known {@link EbookStep}. */
function toStep(raw: string | null): EbookStep {
  const steps: readonly EbookStep[] = [
    "brief",
    "title",
    "cover",
    "toc",
    "chapters",
    "manuscript",
    "export",
  ];
  return steps.find((step) => step === raw) ?? "manuscript";
}

/** Maps a DB row into an {@link EbookDraft} (transient brief fields reset). */
function toDraft(row: EbookRow): EbookDraft {
  return {
    id: row.id,
    title: row.title,
    authorName: row.author_name,
    topic: row.topic,
    targetAudience: row.target_audience,
    tone: row.tone,
    language: "English",
    numChapters: 10,
    kbId: null,
    ctaEnabled: row.cta_enabled ?? false,
    ctaText: row.cta_text ?? "",
    ctaUrl: row.cta_url ?? "",
    bookCoverUrl: row.book_cover_url,
    tableOfContents: toTocEntries(row.table_of_contents),
    chapters: toChapters(row.chapters),
    currentStep: toStep(row.current_step),
    status: row.status,
    shareSlug: row.share_slug,
    allowDownload: row.allow_download,
    isPublic: row.is_public ?? false,
    updatedAt: row.updated_at,
  };
}

/** Maps a DB row into a lightweight {@link EbookSummary}. */
function toSummary(row: EbookRow): EbookSummary {
  return {
    id: row.id,
    title: row.title,
    bookCoverUrl: row.book_cover_url,
    status: row.status,
    chapterCount: toChapters(row.chapters).length,
    updatedAt: row.updated_at,
  };
}

/** The persisted columns shared by insert and update. */
function persistedColumns(draft: EbookDraft): {
  title: string;
  author_name: string;
  topic: string;
  target_audience: string;
  tone: string;
  cta_enabled: boolean;
  cta_text: string;
  cta_url: string;
  table_of_contents: Json;
  chapters: Json;
  book_cover_url: string | null;
  current_step: string;
  status: string;
} {
  return {
    title: draft.title,
    author_name: draft.authorName,
    topic: draft.topic,
    target_audience: draft.targetAudience,
    tone: draft.tone,
    cta_enabled: draft.ctaEnabled,
    cta_text: draft.ctaText,
    cta_url: draft.ctaUrl,
    table_of_contents: draft.tableOfContents as unknown as Json,
    chapters: draft.chapters as unknown as Json,
    book_cover_url: draft.bookCoverUrl,
    current_step: draft.currentStep,
    status: draft.status,
  };
}

// ---------------------------------------------------------------------------
// Generation edge functions (JSON)
// ---------------------------------------------------------------------------

/** Success body of `generate-ebook-title`. */
interface GenerateTitleResponse {
  readonly titles?: readonly { title?: string; rationale?: string }[];
}

/**
 * Generates five title suggestions for the brief. Throws {@link ApiError} on any
 * failure (edge error, empty result).
 */
export async function generateTitles(input: {
  readonly topic: string;
  readonly targetAudience: string;
  readonly tone: string;
  readonly language: string;
}): Promise<readonly TitleSuggestion[]> {
  const { data, error, response } = (await supabase.functions.invoke<GenerateTitleResponse>(
    GENERATE_TITLE_FUNCTION,
    {
      body: {
        topic: input.topic,
        targetAudience: input.targetAudience,
        tone: input.tone,
        language: input.language,
      },
    },
  )) as { data: GenerateTitleResponse | null; error: unknown; response?: Response };

  if (error !== null) {
    throw await toEdgeFunctionError(error, response, "generate_title_error");
  }
  const titles = data?.titles;
  if (titles === undefined || titles.length === 0) {
    throw new ApiError("No titles were returned. Try again.", "empty_result");
  }
  return titles.map((t) => ({
    title: typeof t.title === "string" ? t.title : "",
    rationale: typeof t.rationale === "string" ? t.rationale : "",
  }));
}

/** Success body of `generate-book-cover`. */
interface GenerateCoverResponse {
  readonly imageUrl?: string;
  readonly error?: string;
}

/**
 * Generates a book-cover image URL. Content-policy declines arrive as a non-2xx
 * `{ error }` body, surfaced verbatim under {@link CONTENT_POLICY_CODE}. Throws
 * {@link ApiError} on any failure.
 */
export async function generateCover(input: {
  readonly title: string;
  readonly author: string;
  readonly genre?: string;
  readonly style?: string;
  readonly additionalDetails?: string;
}): Promise<string> {
  const { data, error, response } = (await supabase.functions.invoke<GenerateCoverResponse>(
    GENERATE_COVER_FUNCTION,
    {
      body: {
        title: input.title,
        author: input.author,
        genre: input.genre ?? "Non-Fiction",
        style: input.style ?? "Modern and Professional",
        additionalDetails: input.additionalDetails ?? "",
      },
    },
  )) as { data: GenerateCoverResponse | null; error: unknown; response?: Response };

  if (error !== null) {
    const normalized = await toEdgeFunctionError(error, response, "generate_cover_error");
    if (/content policy/i.test(normalized.message)) {
      throw new ApiError(normalized.message, CONTENT_POLICY_CODE);
    }
    throw normalized;
  }
  const imageUrl = data?.imageUrl;
  if (typeof imageUrl !== "string" || imageUrl === "") {
    throw new ApiError("No cover image was returned. Try again.", "empty_result");
  }
  return imageUrl;
}

/** Success body of `generate-table-of-contents`. */
interface GenerateTocResponse {
  readonly tableOfContents?: unknown;
}

/**
 * Generates a table of contents. Throws {@link ApiError} on any failure (edge
 * error, empty result).
 */
export async function generateTableOfContents(input: {
  readonly title: string;
  readonly topic: string;
  readonly targetAudience: string;
  readonly tone: string;
  readonly numChapters: number;
  readonly language: string;
}): Promise<readonly TocEntry[]> {
  const { data, error, response } = (await supabase.functions.invoke<GenerateTocResponse>(
    GENERATE_TOC_FUNCTION,
    {
      body: {
        title: input.title,
        topic: input.topic,
        targetAudience: input.targetAudience,
        tone: input.tone,
        numChapters: input.numChapters,
        language: input.language,
      },
    },
  )) as { data: GenerateTocResponse | null; error: unknown; response?: Response };

  if (error !== null) {
    throw await toEdgeFunctionError(error, response, "generate_toc_error");
  }
  const toc = toTocEntries(data?.tableOfContents);
  if (toc.length === 0) {
    throw new ApiError("No table of contents was returned. Try again.", "empty_result");
  }
  return toc;
}

/** Success body of `search-knowledge-base`. */
interface SearchKbResponse {
  readonly chunks?: readonly Record<string, unknown>[];
}

/**
 * Fetches knowledge-base context for a chapter, joined into a single string.
 * Returns "" when the KB yields nothing. Throws {@link ApiError} on a hard edge
 * failure (the caller may choose to continue without grounding).
 */
export async function fetchKnowledgeBaseContext(input: {
  readonly query: string;
  readonly kbId: string;
  readonly matchCount?: number;
}): Promise<string> {
  const { data, error, response } = (await supabase.functions.invoke<SearchKbResponse>(
    SEARCH_KB_FUNCTION,
    {
      body: { query: input.query, kbId: input.kbId, matchCount: input.matchCount ?? 10 },
    },
  )) as { data: SearchKbResponse | null; error: unknown; response?: Response };

  if (error !== null) {
    throw await toEdgeFunctionError(error, response, "search_kb_error");
  }
  const chunks = data?.chunks;
  if (chunks === undefined) {
    return "";
  }
  return chunks
    .map((chunk) => {
      const content = chunk.content ?? chunk.chunk_text ?? chunk.text;
      return typeof content === "string" ? content : "";
    })
    .filter((text) => text !== "")
    .join("\n\n");
}

/** Lists the signed-in user's knowledge bases. Throws {@link ApiError}. */
export async function listKnowledgeBases(userId: string): Promise<readonly KnowledgeBaseOption[]> {
  const { data, error } = (await supabase
    .from(KNOWLEDGE_BASES_TABLE)
    .select("id, name, color")
    .eq("user_id", userId)
    .order("name")) as {
    data: { id: string; name: string; color: string | null }[] | null;
    error: unknown;
  };

  if (error !== null) {
    throw toApiError(error);
  }
  return (data ?? []).map((kb) => ({
    id: kb.id,
    name: kb.name,
    color: kb.color ?? "#10b981",
  }));
}

// ---------------------------------------------------------------------------
// Streaming chapter generation (SSE via raw fetch)
// ---------------------------------------------------------------------------

/** Input for one streamed chapter request. */
export interface StreamChapterInput {
  /** The project being written (supplies book-level context). */
  readonly draft: EbookDraft;
  /** The TOC entry for the chapter to write. */
  readonly chapter: TocEntry;
  /** Total chapters in the book. */
  readonly totalChapters: number;
  /** Summary of the chapters written so far. */
  readonly previousSummary: string;
  /** Optional knowledge-base grounding text. */
  readonly knowledgeBaseContent: string;
}

/**
 * Streams one chapter from `generate-chapter`, invoking `onDelta` with the full
 * accumulated content after each SSE token. Resolves with the final content, or
 * an empty string when aborted via `signal`. Throws {@link ApiError} on a
 * non-2xx status (reading the `{ error }` body) or a network failure.
 *
 * This is the foundation's first streaming service: the caller (the streaming
 * hook) owns the pause/resume, retry, and persistence loop around it.
 */
export async function streamChapter(
  input: StreamChapterInput,
  onDelta: (content: string) => void,
  signal: AbortSignal,
): Promise<string> {
  const headers = await getFunctionAuthHeaders();
  let response: Response;
  try {
    response = await fetch(`${functionsBaseUrl()}/generate-chapter`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      signal,
      body: JSON.stringify({
        bookTitle: input.draft.title,
        bookTopic: input.draft.topic,
        targetAudience: input.draft.targetAudience,
        tone: input.draft.tone,
        language: input.draft.language,
        chapterNumber: input.chapter.chapterNumber,
        chapterTitle: input.chapter.title,
        chapterDescription: input.chapter.description,
        keyPoints: input.chapter.keyPoints,
        previousChaptersSummary: input.previousSummary,
        ctaEnabled: input.draft.ctaEnabled,
        ctaText: input.draft.ctaText,
        ctaUrl: input.draft.ctaUrl,
        totalChapters: input.totalChapters,
        knowledgeBaseContent: input.knowledgeBaseContent,
      }),
    });
  } catch (error) {
    if (signal.aborted) {
      return "";
    }
    throw toApiError(error);
  }

  if (!response.ok || response.body === null) {
    const body: unknown = await response.json().catch(() => null);
    const message = extractErrorMessage(body);
    throw new ApiError(
      message ?? `Failed to generate chapter (HTTP ${response.status.toString()}).`,
      "generate_chapter_error",
    );
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let textBuffer = "";
  let accumulated = "";

  try {
    for (;;) {
      if (signal.aborted) {
        await reader.cancel().catch(() => undefined);
        return "";
      }
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      textBuffer += decoder.decode(value, { stream: true });

      let newlineIndex = textBuffer.indexOf("\n");
      while (newlineIndex !== -1) {
        let line = textBuffer.slice(0, newlineIndex);
        textBuffer = textBuffer.slice(newlineIndex + 1);
        if (line.endsWith("\r")) {
          line = line.slice(0, -1);
        }
        newlineIndex = textBuffer.indexOf("\n");

        if (line.startsWith(":") || line.trim() === "" || !line.startsWith("data: ")) {
          continue;
        }
        const jsonStr = line.slice(6).trim();
        if (jsonStr === "[DONE]") {
          break;
        }
        try {
          const parsed: unknown = JSON.parse(jsonStr);
          const content = extractDeltaContent(parsed);
          if (content !== null) {
            accumulated += content;
            onDelta(accumulated);
          }
        } catch {
          // Incomplete JSON chunk — handled on the next read.
        }
      }
    }
  } catch (error) {
    if (signal.aborted) {
      return "";
    }
    throw toApiError(error);
  }

  return accumulated;
}

/** Extracts `choices[0].delta.content` from an OpenAI-style SSE payload. */
function extractDeltaContent(parsed: unknown): string | null {
  if (typeof parsed !== "object" || parsed === null || !("choices" in parsed)) {
    return null;
  }
  const choices = (parsed as { choices: unknown }).choices;
  if (!Array.isArray(choices) || choices.length === 0) {
    return null;
  }
  const first: unknown = choices[0];
  if (typeof first !== "object" || first === null || !("delta" in first)) {
    return null;
  }
  const delta = (first as { delta: unknown }).delta;
  if (typeof delta !== "object" || delta === null || !("content" in delta)) {
    return null;
  }
  const content = (delta as { content: unknown }).content;
  return typeof content === "string" ? content : null;
}

// ---------------------------------------------------------------------------
// Binary export + translation (raw fetch)
// ---------------------------------------------------------------------------

function exportFunctionName(format: ExportFormat): string {
  if (format === "pdf") {
    return "export-ebook-pdf";
  }
  if (format === "docx") {
    return "export-ebook-docx";
  }
  if (format === "epub") {
    return "export-ebook-epub";
  }
  return "export-ebook";
}

/**
 * Exports a saved book to `format`, returning the file blob. Throws
 * {@link ApiError} on a non-2xx status (reading the `{ error }` body).
 */
export async function exportEbook(input: {
  readonly bookId: string;
  readonly format: ExportFormat;
}): Promise<Blob> {
  const headers = await getFunctionAuthHeaders();
  let response: Response;
  try {
    response = await fetch(`${functionsBaseUrl()}/${exportFunctionName(input.format)}`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ bookId: input.bookId, format: input.format }),
    });
  } catch (error) {
    throw toApiError(error);
  }
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    const message = extractErrorMessage(body);
    throw new ApiError(
      message ?? `Export failed (HTTP ${response.status.toString()}).`,
      "export_error",
    );
  }
  return response.blob();
}

/** Result of a successful translation. */
export interface TranslationResult {
  /** Id of the newly created translated book. */
  readonly newBookId: string;
  /** The translated title. */
  readonly translatedTitle: string;
}

/** Body of the `translate-ebook` response. */
interface TranslateResponse {
  readonly newBookId?: string;
  readonly translatedTitle?: string;
  readonly error?: string;
}

/**
 * Translates a saved book into `targetLanguage`, creating a new book. Throws
 * {@link ApiError} on a non-2xx status (reading the `{ error }` body).
 */
export async function translateEbook(input: {
  readonly bookId: string;
  readonly targetLanguage: string;
}): Promise<TranslationResult> {
  const headers = await getFunctionAuthHeaders();
  let response: Response;
  try {
    response = await fetch(`${functionsBaseUrl()}/translate-ebook`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ bookId: input.bookId, targetLanguage: input.targetLanguage }),
    });
  } catch (error) {
    throw toApiError(error);
  }
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    const message = extractErrorMessage(body);
    throw new ApiError(message ?? "Translation failed.", "translate_error");
  }
  const parsed: unknown = await response.json().catch(() => null);
  const result = parsed as TranslateResponse | null;
  if (
    result === null ||
    typeof result.newBookId !== "string" ||
    result.newBookId === "" ||
    typeof result.translatedTitle !== "string"
  ) {
    throw new ApiError("Translation returned an unexpected response.", "translate_error");
  }
  return { newBookId: result.newBookId, translatedTitle: result.translatedTitle };
}

// ---------------------------------------------------------------------------
// Project persistence (ebook_projects table)
// ---------------------------------------------------------------------------

/** Loads a single project by id. Throws {@link ApiError} when missing/failed. */
export async function loadProject(id: string): Promise<EbookDraft> {
  const { data, error } = (await supabase
    .from(EBOOK_PROJECTS_TABLE)
    .select("*")
    .eq("id", id)
    .maybeSingle()) as { data: EbookRow | null; error: unknown };

  if (error !== null) {
    throw toApiError(error);
  }
  if (data === null) {
    throw new ApiError("This ebook project was not found.", "not_found");
  }
  return toDraft(data);
}

/**
 * Inserts a new project or updates the existing one, returning the row id.
 * Throws {@link ApiError} on any PostgREST/network failure.
 */
export async function saveProject(draft: EbookDraft, userId: string): Promise<string> {
  const columns = persistedColumns(draft);

  if (draft.id !== null) {
    const update: TablesUpdate<"ebook_projects"> = {
      ...columns,
      updated_at: new Date().toISOString(),
    };
    const { error } = await supabase
      .from(EBOOK_PROJECTS_TABLE)
      .update(update)
      .eq("id", draft.id);
    if (error !== null) {
      throw toApiError(error);
    }
    return draft.id;
  }

  const insert: TablesInsert<"ebook_projects"> = { ...columns, user_id: userId };
  const { data, error } = (await supabase
    .from(EBOOK_PROJECTS_TABLE)
    .insert(insert)
    .select("id")
    .single()) as { data: { id: string } | null; error: unknown };
  if (error !== null) {
    throw toApiError(error);
  }
  if (data === null) {
    throw new ApiError("Failed to save the ebook project.", "save_error");
  }
  return data.id;
}

/**
 * Persists just the written chapters (and updated_at) for an existing project.
 * Used by the streaming loop after each chapter so progress survives a refresh.
 */
export async function saveChapters(
  id: string,
  chapters: readonly ChapterContent[],
  status: string,
): Promise<void> {
  const update: TablesUpdate<"ebook_projects"> = {
    chapters: chapters as unknown as Json,
    status,
    updated_at: new Date().toISOString(),
  };
  const { error } = await supabase.from(EBOOK_PROJECTS_TABLE).update(update).eq("id", id);
  if (error !== null) {
    throw toApiError(error);
  }
}

/** Lists the user's most recent projects (newest first). Throws {@link ApiError}. */
export async function listRecentProjects(
  userId: string,
  limit = 6,
): Promise<readonly EbookSummary[]> {
  const { data, error } = (await supabase
    .from(EBOOK_PROJECTS_TABLE)
    .select("*")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .limit(limit)) as { data: EbookRow[] | null; error: unknown };

  if (error !== null) {
    throw toApiError(error);
  }
  return (data ?? []).map(toSummary);
}

/** Deletes a project by id. Throws {@link ApiError} on failure. */
export async function deleteProject(id: string): Promise<void> {
  const { error } = await supabase.from(EBOOK_PROJECTS_TABLE).delete().eq("id", id);
  if (error !== null) {
    throw toApiError(error);
  }
}

/**
 * Publishes a share slug for a saved book, enforcing global uniqueness. Throws
 * {@link ApiError} when the slug is taken or the write fails.
 */
export async function publishShareLink(input: {
  readonly bookId: string;
  readonly slug: string;
}): Promise<string> {
  const { data: existing, error: lookupError } = (await supabase
    .from(EBOOK_PROJECTS_TABLE)
    .select("id")
    .eq("share_slug", input.slug)
    .maybeSingle()) as { data: { id: string } | null; error: unknown };

  if (lookupError !== null) {
    throw toApiError(lookupError);
  }
  if (existing !== null && existing.id !== input.bookId) {
    throw new ApiError("That custom link is already taken. Please choose another.", "slug_taken");
  }

  const update: TablesUpdate<"ebook_projects"> = { share_slug: input.slug, allow_download: true };
  const { error } = await supabase.from(EBOOK_PROJECTS_TABLE).update(update).eq("id", input.bookId);
  if (error !== null) {
    throw toApiError(error);
  }
  return input.slug;
}

/**
 * Uploads a chapter image to the `ebook-images` bucket and returns its public
 * URL. Throws {@link ApiError} on failure.
 */
export async function uploadChapterImage(input: {
  readonly file: File;
  readonly userId: string;
}): Promise<string> {
  const extension = input.file.name.split(".").pop() ?? "png";
  const path = `${input.userId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from(EBOOK_IMAGES_BUCKET)
    .upload(path, input.file, { upsert: false });
  if (error !== null) {
    throw toApiError(error);
  }
  const { data } = supabase.storage.from(EBOOK_IMAGES_BUCKET).getPublicUrl(path);
  if (data.publicUrl === "") {
    throw new ApiError("Failed to resolve the uploaded image URL.", "upload_error");
  }
  return data.publicUrl;
}
