/**
 * @file Share service: typed reads for every public no-login /share/* page.
 * @layer feature:share (api)
 *
 * Allowed imports: @/v2/* (api layer), @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Services are the ONLY place this feature touches `@/shared/supabase`. They
 * take plain arguments, return plain data, and throw {@link ApiError}. Every
 * page here is ungated, so reads run with the anon key for logged-out visitors;
 * RLS exposes only rows that carry a `share_slug`.
 */
import { supabase, type Tables } from "@/shared/supabase";
import { ApiError, toApiError } from "@/v2/api/errors";

// ── Result types (UI-facing subsets of each shared row) ──────────────────────

/** A shared AI prompt (`/share/:slug`). */
export type SharedPrompt = Pick<
  Tables<"prompts">,
  | "id"
  | "title"
  | "category"
  | "complexity_level"
  | "image_url"
  | "original_prompt"
  | "enhanced_prompt"
  | "usage_notes"
  | "user_id"
> & { techniques_used: string[] };

/** A shared generated photo (`/shared-photo/:slug`). */
export type SharedPhoto = Pick<
  Tables<"user_images">,
  "id" | "title" | "description" | "image_url" | "model_used" | "created_at" | "prompt_used" | "user_id"
>;

/** A shared generated video (`/shared-video/:slug`). */
export type SharedVideo = Pick<
  Tables<"user_videos">,
  "id" | "title" | "description" | "video_url" | "model_used" | "created_at" | "prompt_used" | "user_id"
>;

/** A shared VSL script (`/vsl/:slug`). */
export type SharedVsl = Pick<
  Tables<"vsl_projects">,
  "id" | "project_name" | "product_name" | "generated_script" | "tone" | "user_id"
>;

/** One chapter of a shared ebook. */
export interface EbookChapter {
  chapterNumber: number;
  title: string;
  content: string;
}

/** One page of a shared coloring book. */
export interface ColoringPage {
  pageNumber: number;
  prompt: string;
  imageUrl: string;
}

/** A shared ebook (`/shared-book/:slug`). */
export type SharedEbook = Pick<
  Tables<"ebook_projects">,
  "id" | "title" | "author_name" | "book_cover_url" | "topic" | "allow_download" | "user_id"
> & { kind: "ebook"; chapters: EbookChapter[] };

/** A shared coloring book (`/shared-book/:slug`). */
export type SharedColoringBook = Pick<
  Tables<"coloring_book_projects">,
  "id" | "title" | "author_name" | "book_cover_url" | "theme" | "allow_download" | "user_id"
> & { kind: "coloring"; pages: ColoringPage[] };

/** `/shared-book/:slug` resolves to whichever kind owns the slug. */
export type SharedBook = SharedEbook | SharedColoringBook;

// ── JSON narrowers (Json columns → strict shapes) ────────────────────────────

function toStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  return (raw as unknown[]).filter((value): value is string => typeof value === "string");
}

function toChapters(raw: unknown): EbookChapter[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const chapters: EbookChapter[] = [];
  (raw as unknown[]).forEach((item, index) => {
    if (typeof item !== "object" || item === null) {
      return;
    }
    const record = item as Record<string, unknown>;
    chapters.push({
      chapterNumber: typeof record.chapterNumber === "number" ? record.chapterNumber : index + 1,
      title: typeof record.title === "string" ? record.title : "",
      content: typeof record.content === "string" ? record.content : "",
    });
  });
  return chapters;
}

function toColoringPages(raw: unknown): ColoringPage[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const pages: ColoringPage[] = [];
  (raw as unknown[]).forEach((item, index) => {
    if (typeof item !== "object" || item === null) {
      return;
    }
    const record = item as Record<string, unknown>;
    pages.push({
      pageNumber: typeof record.pageNumber === "number" ? record.pageNumber : index + 1,
      prompt: typeof record.prompt === "string" ? record.prompt : "",
      imageUrl: typeof record.imageUrl === "string" ? record.imageUrl : "",
    });
  });
  return pages;
}

// ── Column projections ───────────────────────────────────────────────────────

const PROMPT_COLUMNS =
  "id, title, category, complexity_level, image_url, original_prompt, enhanced_prompt, techniques_used, usage_notes, user_id";
const PHOTO_COLUMNS = "id, title, description, image_url, model_used, created_at, prompt_used, user_id";
const VIDEO_COLUMNS = "id, title, description, video_url, model_used, created_at, prompt_used, user_id";
const EBOOK_COLUMNS = "id, title, author_name, book_cover_url, topic, chapters, allow_download, user_id";
const COLORING_COLUMNS = "id, title, author_name, book_cover_url, theme, pages, allow_download, user_id";
const VSL_COLUMNS = "id,project_name,product_name,generated_script,tone,user_id";

// ── Services ─────────────────────────────────────────────────────────────────

/** Fetches a shared prompt by its public slug. */
export async function fetchSharedPrompt(slug: string): Promise<SharedPrompt | null> {
  const { data, error } = await supabase
    .from("prompts")
    .select(PROMPT_COLUMNS)
    .eq("share_slug", slug)
    .maybeSingle();
  if (error) {
    throw toApiError(error);
  }
  if (!data) {
    return null;
  }
  return { ...data, techniques_used: toStringArray(data.techniques_used) };
}

/** Fetches a shared photo by its public slug. */
export async function fetchSharedPhoto(slug: string): Promise<SharedPhoto | null> {
  const { data, error } = await supabase
    .from("user_images")
    .select(PHOTO_COLUMNS)
    .eq("share_slug", slug)
    .maybeSingle();
  if (error) {
    throw toApiError(error);
  }
  return data;
}

/** Fetches a shared video by its public slug. */
export async function fetchSharedVideo(slug: string): Promise<SharedVideo | null> {
  const { data, error } = await supabase
    .from("user_videos")
    .select(VIDEO_COLUMNS)
    .eq("share_slug", slug)
    .maybeSingle();
  if (error) {
    throw toApiError(error);
  }
  return data;
}

/**
 * Fetches a shared "book" by slug. A slug belongs to either an ebook or a
 * coloring book; we probe ebooks first, then coloring books (mirrors v1).
 */
export async function fetchSharedBook(slug: string): Promise<SharedBook | null> {
  const ebook = await supabase
    .from("ebook_projects")
    .select(EBOOK_COLUMNS)
    .eq("share_slug", slug)
    .maybeSingle();
  if (ebook.error) {
    throw toApiError(ebook.error);
  }
  if (ebook.data) {
    const result: SharedBook = {
      ...ebook.data,
      kind: "ebook",
      chapters: toChapters(ebook.data.chapters),
    };
    return result;
  }

  const coloring = await supabase
    .from("coloring_book_projects")
    .select(COLORING_COLUMNS)
    .eq("share_slug", slug)
    .maybeSingle();
  if (coloring.error) {
    throw toApiError(coloring.error);
  }
  if (coloring.data) {
    const result: SharedBook = {
      ...coloring.data,
      kind: "coloring",
      pages: toColoringPages(coloring.data.pages),
    };
    return result;
  }

  return null;
}

/** Reads the Supabase REST config from the Vite env (throws if unconfigured). */
function supabaseRestConfig(): { url: string; anonKey: string } {
  const url: unknown = import.meta.env.VITE_SUPABASE_URL;
  const anonKey: unknown = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (typeof url !== "string" || url === "" || typeof anonKey !== "string" || anonKey === "") {
    throw new ApiError("The share service is not configured.", "config_error");
  }
  return { url, anonKey };
}

/**
 * Fetches a shared VSL script by slug.
 *
 * @remarks Read via REST with the anon key (not the session-aware client) so
 * the public page renders identically whether or not the viewer is signed in —
 * this mirrors the original standalone page, which deliberately bypassed the
 * session to keep owner-scoped RLS from hiding a shared row.
 */
export async function fetchSharedVsl(slug: string): Promise<SharedVsl | null> {
  const { url, anonKey } = supabaseRestConfig();
  const params = new URLSearchParams({
    share_slug: `eq.${slug}`,
    select: VSL_COLUMNS,
    limit: "1",
  });
  const response = await fetch(`${url}/rest/v1/vsl_projects?${params.toString()}`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
  });
  if (!response.ok) {
    throw new ApiError(`Failed to load the VSL (status ${String(response.status)}).`, "network_error");
  }
  const rows: unknown = await response.json();
  if (!Array.isArray(rows) || rows.length === 0) {
    return null;
  }
  return rows[0] as SharedVsl;
}

/** Resolves a content owner's affiliate referral link (for the "create yours" CTA). */
export async function fetchAffiliateLink(ownerUserId: string): Promise<string | null> {
  const { data, error } = await supabase.rpc("get_affiliate_link_by_user_id", {
    _user_id: ownerUserId,
  });
  if (error) {
    throw toApiError(error);
  }
  return typeof data === "string" && data !== "" ? data : null;
}
