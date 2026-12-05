/**
 * @file Coloring Book Generator service: page/cover generation, photo→coloring
 *   conversion, PDF export, and project + LoRA persistence — every failure
 *   normalized to {@link ApiError}.
 * @layer feature:coloring-book-generator (api)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * The ONLY coloring-book-generator module that touches `@/shared/supabase`.
 * Edge functions report EVERY failure (bad input, rate limit, payment,
 * content-policy decline, provider outage) as a non-2xx status with a
 * `{ error }` JSON body; `@supabase/functions-js` collapses those into an error
 * result with `data: null` and the raw {@link Response} on `response`, so the
 * human-readable reason is read from `response.json()`. The PDF export returns a
 * binary body, which `functions.invoke` would text-decode, so it is fetched
 * directly with an explicit auth header instead.
 */
import { getFunctionAuthHeaders } from "@/shared/function-auth";
import { supabase, type Tables, type TablesInsert, type TablesUpdate } from "@/shared/supabase";
import { ApiError, toApiError } from "@/v2/api/errors";
import { DEFAULT_GENERATION_MODE } from "./constants";
import type {
  BookSize,
  ColoringBookProject,
  ColoringPage,
  ExportProject,
  GenerationMode,
  TrainedLora,
} from "./types";

const GENERATE_PAGE_FUNCTION = "generate-coloring-page";
const CONVERT_IMAGE_FUNCTION = "image-to-coloring-page";
const GENERATE_COVER_FUNCTION = "generate-book-cover";
const EXPORT_FUNCTION = "export-coloring-book-pdf-v2";
const PROJECTS_TABLE = "coloring_book_projects";
const LORAS_TABLE = "trained_loras";

// ---------------------------------------------------------------------------
// Shared invoke plumbing (mirrors the v2 edge-error contract).
// ---------------------------------------------------------------------------

/** A raw invoke result narrowed to a type-safe shape. */
interface InvokeResult<T> {
  readonly data: T | null;
  readonly error: unknown;
  readonly response?: Response;
}

/** Pulls a non-empty string field out of a parsed JSON body, if any. */
function extractStringField(body: unknown, key: string): string | null {
  if (typeof body !== "object" || body === null || !(key in body)) {
    return null;
  }
  const value = (body as Record<string, unknown>)[key];
  return typeof value === "string" && value !== "" ? value : null;
}

/**
 * Normalizes a failed edge invocation into an {@link ApiError}. Reads the raw
 * response body first (the only place the real message lives): every failure
 * arrives as a plain `{ error }` reason, surfaced verbatim under `code`.
 * Anything unreadable falls back to {@link toApiError} (network errors have no
 * response at all).
 */
async function toEdgeFunctionError(
  error: unknown,
  response: Response | undefined,
  code: string,
): Promise<ApiError> {
  if (response !== undefined) {
    try {
      const body: unknown = await response.json();
      const message = extractStringField(body, "error");
      if (message !== null) {
        return new ApiError(message, code);
      }
    } catch {
      // Body missing or not JSON — fall through to the generic normalization.
    }
  }
  return toApiError(error);
}

/** Builds `{ loraUrl?, loraTriggerPhrase? }` from optional LoRA fields. */
function loraBody(loraUrl?: string, loraTriggerPhrase?: string): Record<string, string> {
  const body: Record<string, string> = {};
  if (loraUrl !== undefined && loraUrl !== "") {
    body.loraUrl = loraUrl;
  }
  if (loraTriggerPhrase !== undefined && loraTriggerPhrase !== "") {
    body.loraTriggerPhrase = loraTriggerPhrase;
  }
  return body;
}

// ---------------------------------------------------------------------------
// Interior page generation.
// ---------------------------------------------------------------------------

/** Everything needed to render one interior coloring page. */
export interface GenerateColoringPageInput {
  /** Theme keyword or free-form page description. */
  readonly theme: string;
  /** 1-based page position. */
  readonly pageNumber: number;
  /** Total pages in the book (steers composition/variety). */
  readonly totalPages: number;
  /** Trim size string (e.g. "8.5x11"). */
  readonly bookSize: string;
  /** Optional custom-style model URL. */
  readonly loraUrl?: string;
  /** Trigger phrase for {@link loraUrl}. */
  readonly loraTriggerPhrase?: string;
}

/** A generated interior page. */
export interface GeneratedColoringPage {
  readonly imageUrl: string;
  readonly prompt: string;
  readonly message: string;
}

interface GeneratePageResponse {
  readonly imageUrl?: string;
  readonly prompt?: string;
  readonly message?: string;
}

/**
 * Generates a single interior coloring page via `generate-coloring-page`.
 * Throws {@link ApiError} on any failure or an empty result.
 */
export async function generateColoringPage(
  input: GenerateColoringPageInput,
): Promise<GeneratedColoringPage> {
  const { data, error, response } = (await supabase.functions.invoke<GeneratePageResponse>(
    GENERATE_PAGE_FUNCTION,
    {
      body: {
        theme: input.theme,
        pageNumber: input.pageNumber,
        totalPages: input.totalPages,
        bookSize: input.bookSize,
        ...loraBody(input.loraUrl, input.loraTriggerPhrase),
      },
    },
  )) as InvokeResult<GeneratePageResponse>;

  if (error !== null) {
    throw await toEdgeFunctionError(error, response, "generate_coloring_page_error");
  }
  const imageUrl = extractStringField(data, "imageUrl");
  if (imageUrl === null) {
    throw new ApiError(
      "The coloring page came back empty. Please try again.",
      "generate_coloring_page_error",
    );
  }
  return {
    imageUrl,
    prompt: extractStringField(data, "prompt") ?? "",
    message: extractStringField(data, "message") ?? "",
  };
}

// ---------------------------------------------------------------------------
// Photo → coloring page conversion.
// ---------------------------------------------------------------------------

/** Input for converting an uploaded photo into a coloring page. */
export interface ConvertImageInput {
  /** Source image as a data URL or a remote URL. */
  readonly imageUrl: string;
  readonly loraUrl?: string;
  readonly loraTriggerPhrase?: string;
}

/** A converted coloring page. */
export interface ConvertedColoringPage {
  readonly coloringPageUrl: string;
  readonly message: string;
}

interface ConvertResponse {
  readonly coloringPageUrl?: string;
  readonly message?: string;
}

/**
 * Converts a photo into a line-art coloring page via `image-to-coloring-page`.
 * A content-policy refusal arrives as a `{ error }` body and is surfaced as its
 * (already user-friendly) message. Throws {@link ApiError} on any failure.
 */
export async function convertImageToColoringPage(
  input: ConvertImageInput,
): Promise<ConvertedColoringPage> {
  const { data, error, response } = (await supabase.functions.invoke<ConvertResponse>(
    CONVERT_IMAGE_FUNCTION,
    {
      body: {
        imageUrl: input.imageUrl,
        ...loraBody(input.loraUrl, input.loraTriggerPhrase),
      },
    },
  )) as InvokeResult<ConvertResponse>;

  if (error !== null) {
    throw await toEdgeFunctionError(error, response, "convert_image_error");
  }
  const coloringPageUrl = extractStringField(data, "coloringPageUrl");
  if (coloringPageUrl === null) {
    throw new ApiError(
      "The converted page came back empty. Please try again.",
      "convert_image_error",
    );
  }
  return { coloringPageUrl, message: extractStringField(data, "message") ?? "" };
}

// ---------------------------------------------------------------------------
// Cover generation (shares the book-cover edge function).
// ---------------------------------------------------------------------------

/** A complete brief for a coloring-book cover. */
export interface CoverInput {
  readonly title: string;
  readonly author: string;
  readonly genre: string;
  readonly style: string;
  readonly loraUrl?: string;
  readonly loraTriggerPhrase?: string;
  readonly additionalDetails?: string;
}

interface CoverResponse {
  readonly imageUrl?: string;
}

/**
 * Generates a coloring-book cover via `generate-book-cover` and returns the
 * image URL. Throws {@link ApiError} on any failure or an empty result.
 */
export async function generateColoringBookCover(input: CoverInput): Promise<string> {
  const { data, error, response } = (await supabase.functions.invoke<CoverResponse>(
    GENERATE_COVER_FUNCTION,
    {
      body: {
        title: input.title,
        author: input.author,
        genre: input.genre,
        style: input.style,
        ...loraBody(input.loraUrl, input.loraTriggerPhrase),
        ...(input.additionalDetails !== undefined && input.additionalDetails !== ""
          ? { additionalDetails: input.additionalDetails }
          : {}),
      },
    },
  )) as InvokeResult<CoverResponse>;

  if (error !== null) {
    throw await toEdgeFunctionError(error, response, "generate_cover_error");
  }
  const imageUrl = extractStringField(data, "imageUrl");
  if (imageUrl === null) {
    throw new ApiError("The cover came back empty. Please try again.", "generate_cover_error");
  }
  return imageUrl;
}

// ---------------------------------------------------------------------------
// PDF export (binary body → direct fetch).
// ---------------------------------------------------------------------------

/** Resolves the Supabase Edge Functions base URL, or throws if unconfigured. */
function functionsBaseUrl(): string {
  const raw: unknown = import.meta.env.VITE_SUPABASE_URL;
  if (typeof raw !== "string" || raw.trim() === "") {
    throw new ApiError("The export service is not configured.", "config_error");
  }
  return `${raw.replace(/\/+$/, "")}/functions/v1`;
}

/**
 * Exports the (pre-compressed) project to a PDF blob via
 * `export-coloring-book-pdf-v2`. Uses a direct fetch because the function
 * returns a binary body that `functions.invoke` would text-decode. Throws
 * {@link ApiError} on any failure (unconfigured, expired session, >30 pages,
 * provider outage).
 */
export async function exportColoringBookPdf(project: ExportProject): Promise<Blob> {
  let headers: { Authorization: string };
  try {
    headers = await getFunctionAuthHeaders();
  } catch (error) {
    throw toApiError(error);
  }

  let response: Response;
  try {
    response = await fetch(`${functionsBaseUrl()}/${EXPORT_FUNCTION}`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ project, format: "pdf" }),
    });
  } catch (error) {
    throw toApiError(error);
  }

  if (!response.ok) {
    throw await toEdgeFunctionError(
      new Error(`Export failed with status ${response.status.toString()}.`),
      response,
      "export_pdf_error",
    );
  }
  return response.blob();
}

// ---------------------------------------------------------------------------
// Custom-style models (LoRAs).
// ---------------------------------------------------------------------------

type LoraRow = Pick<
  Tables<"trained_loras">,
  "id" | "name" | "trigger_phrase" | "lora_url" | "thumbnail_url"
>;

/** Lists the signed-in user's completed custom-style models, newest first. */
export async function listCompletedLoras(): Promise<readonly TrainedLora[]> {
  const { data, error } = await supabase
    .from(LORAS_TABLE)
    .select("id, name, trigger_phrase, lora_url, thumbnail_url")
    .eq("status", "completed")
    .order("created_at", { ascending: false });

  if (error !== null) {
    throw toApiError(error);
  }
  return data.flatMap((row: LoraRow): TrainedLora[] => {
    if (typeof row.lora_url !== "string" || row.lora_url === "") {
      return [];
    }
    return [
      {
        id: row.id,
        name: row.name !== "" ? row.name : "Untitled model",
        triggerPhrase: row.trigger_phrase,
        loraUrl: row.lora_url,
        thumbnailUrl: row.thumbnail_url,
      },
    ];
  });
}

// ---------------------------------------------------------------------------
// Project persistence.
// ---------------------------------------------------------------------------

type ProjectRow = Tables<"coloring_book_projects">;
type ProjectUpdate = TablesUpdate<"coloring_book_projects">;

/** Parses the DB `pages` JSON column into a clean, sorted page list. */
function normalizePages(raw: unknown): readonly ColoringPage[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const pages: ColoringPage[] = [];
  for (const item of raw as unknown[]) {
    if (typeof item !== "object" || item === null) {
      continue;
    }
    const record = item as Record<string, unknown>;
    const pageNumber = typeof record.pageNumber === "number" ? record.pageNumber : undefined;
    const imageUrl = typeof record.imageUrl === "string" ? record.imageUrl : undefined;
    if (pageNumber === undefined || imageUrl === undefined || imageUrl === "") {
      continue;
    }
    const prompt = typeof record.prompt === "string" ? record.prompt : undefined;
    const rotation = typeof record.rotation === "number" ? record.rotation : undefined;
    pages.push({
      pageNumber,
      imageUrl,
      ...(prompt !== undefined ? { prompt } : {}),
      ...(rotation !== undefined ? { rotation } : {}),
    });
  }
  return pages.sort((a, b) => a.pageNumber - b.pageNumber);
}

/** Maps a DB row to the domain {@link ColoringBookProject}. */
function rowToProject(row: ProjectRow): ColoringBookProject {
  return {
    id: row.id,
    title: row.title,
    authorName: row.author_name,
    theme: row.theme,
    numPages: row.num_pages,
    size: row.size as BookSize,
    generationMode: (row.generation_mode ?? DEFAULT_GENERATION_MODE) as GenerationMode,
    loraUrl: row.lora_url ?? undefined,
    loraTriggerPhrase: row.lora_trigger_phrase ?? undefined,
    bookCoverUrl: row.book_cover_url ?? undefined,
    pages: normalizePages(row.pages),
    status: row.status,
  };
}

/** Fields needed to create a project row. */
export interface CreateProjectInput {
  readonly title: string;
  readonly authorName: string;
  readonly theme: string;
  readonly numPages: number;
  readonly size: BookSize;
  readonly generationMode: GenerationMode;
  readonly loraUrl?: string;
  readonly loraTriggerPhrase?: string;
  readonly status?: string;
}

/** Creates a project row for `userId` and returns its new id. */
export async function createColoringBookProject(
  input: CreateProjectInput,
  userId: string,
): Promise<string> {
  const payload: TablesInsert<"coloring_book_projects"> = {
    user_id: userId,
    title: input.title,
    author_name: input.authorName,
    theme: input.theme,
    num_pages: input.numPages,
    size: input.size,
    generation_mode: input.generationMode,
    lora_url: input.loraUrl ?? null,
    lora_trigger_phrase: input.loraTriggerPhrase ?? null,
    status: input.status ?? "draft",
  };
  const { data, error } = await supabase
    .from(PROJECTS_TABLE)
    .insert(payload)
    .select("id")
    .single();

  if (error !== null) {
    throw toApiError(error);
  }
  const id = extractStringField(data, "id");
  if (id === null) {
    throw new ApiError("The project was saved without an id.", "create_project_error");
  }
  return id;
}

/** A partial update to a saved project (only the provided fields change). */
export interface UpdateProjectPatch {
  readonly title?: string;
  readonly authorName?: string;
  readonly theme?: string;
  readonly numPages?: number;
  readonly size?: BookSize;
  readonly generationMode?: GenerationMode;
  readonly loraUrl?: string | null;
  readonly loraTriggerPhrase?: string | null;
  readonly bookCoverUrl?: string | null;
  readonly pages?: readonly ColoringPage[];
  readonly status?: string;
}

/** Applies a partial update to the project row `id`. */
export async function updateColoringBookProject(
  id: string,
  patch: UpdateProjectPatch,
): Promise<void> {
  const payload: ProjectUpdate = {};
  if (patch.title !== undefined) {
    payload.title = patch.title;
  }
  if (patch.authorName !== undefined) {
    payload.author_name = patch.authorName;
  }
  if (patch.theme !== undefined) {
    payload.theme = patch.theme;
  }
  if (patch.numPages !== undefined) {
    payload.num_pages = patch.numPages;
  }
  if (patch.size !== undefined) {
    payload.size = patch.size;
  }
  if (patch.generationMode !== undefined) {
    payload.generation_mode = patch.generationMode;
  }
  if (patch.loraUrl !== undefined) {
    payload.lora_url = patch.loraUrl;
  }
  if (patch.loraTriggerPhrase !== undefined) {
    payload.lora_trigger_phrase = patch.loraTriggerPhrase;
  }
  if (patch.bookCoverUrl !== undefined) {
    payload.book_cover_url = patch.bookCoverUrl;
  }
  if (patch.pages !== undefined) {
    payload.pages = patch.pages as unknown as ProjectUpdate["pages"];
  }
  if (patch.status !== undefined) {
    payload.status = patch.status;
  }

  const { error } = await supabase.from(PROJECTS_TABLE).update(payload).eq("id", id);
  if (error !== null) {
    throw toApiError(error);
  }
}

/** Fetches a single project by id. Throws {@link ApiError} if it is missing. */
export async function fetchColoringBookProject(id: string): Promise<ColoringBookProject> {
  const { data, error } = await supabase
    .from(PROJECTS_TABLE)
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error !== null) {
    throw toApiError(error);
  }
  if (data === null) {
    throw new ApiError("That project could not be found.", "not_found");
  }
  return rowToProject(data);
}
