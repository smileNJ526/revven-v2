/**
 * @file Suno Studio service: calls the `generate-suno-music`,
 *   `generate-suno-lyrics`, and `check-suno-status` edge functions and returns
 *   typed results, normalizing every failure to {@link ApiError}.
 * @layer feature:suno-studio (api)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * The ONLY suno-studio module that touches `@/shared/supabase`. The Suno edge
 * functions report transport failures (bad input 400, rate limit 429, provider
 * outage/timeout 5xx) as a non-2xx status with a `{ error }` JSON body, and
 * application failures inside a 2xx body via a non-200 `code` + human `msg`.
 * `@supabase/functions-js` collapses non-2xx into an error result with
 * `data: null` and the raw {@link Response} on `response`, so the real reason
 * must be read from `response.json().error` — otherwise the caller only sees
 * the library's generic "non-2xx status code" message.
 */
import { supabase } from "@/shared/supabase";
import { ApiError, toApiError } from "@/v2/api/errors";

/** A brief for a single music generation request. */
export interface MusicInput {
  /** Description of the desired music (min 3 chars, enforced by the form). */
  readonly prompt: string;
  /** Custom mode: caller supplies exact lyrics + a required style. */
  readonly customMode: boolean;
  /** Whether to generate an instrumental-only track. */
  readonly instrumental: boolean;
  /** Exact lyrics to sing (used as the request prompt in custom mode). */
  readonly lyrics: string;
  /** Music style (required in custom mode). */
  readonly style: string;
  /** Optional track title (custom mode only). */
  readonly title: string;
}

/** The started music generation job's task id. */
export interface MusicJob {
  /** Provider task id used to poll {@link checkSunoStatus}. */
  readonly taskId: string;
}

/** A brief for a single lyrics generation request. */
export interface LyricsInput {
  /** Description of the theme/mood/story (min 3 chars, enforced by the form). */
  readonly prompt: string;
}

/** The started lyrics generation job's task id. */
export interface LyricsJob {
  /** Provider task id used to poll {@link checkSunoStatus}. */
  readonly taskId: string;
}

/** Terminal + intermediate provider states surfaced by the status check. */
export type SunoStatus =
  | "PENDING"
  | "TEXT_SUCCESS"
  | "FIRST_SUCCESS"
  | "SUCCESS"
  | "FAILED";

/** A generated audio track returned by the status check on success. */
export interface SunoTrack {
  /** Downloadable/streamable audio URL. */
  readonly audioUrl: string;
  /** Cover image URL, or empty when absent. */
  readonly imageUrl: string;
  /** Track title. */
  readonly title: string;
  /** Track duration in seconds (0 when unknown). */
  readonly duration: number;
}

/** The current state of a polled Suno task. */
export interface SunoStatusResult {
  /** Normalized provider status. */
  readonly status: SunoStatus;
  /** Audio tracks available so far (empty until at least FIRST_SUCCESS). */
  readonly tracks: readonly SunoTrack[];
  /** Generated lyrics text, when this task is a lyrics task. */
  readonly lyrics: string;
}

const GENERATE_MUSIC_FUNCTION = "generate-suno-music";
const GENERATE_LYRICS_FUNCTION = "generate-suno-lyrics";
const CHECK_STATUS_FUNCTION = "check-suno-status";
const MUSIC_MODEL = "V5";

/** Success/error envelope shared by every Suno edge function. */
interface SunoEnvelope {
  readonly code?: number;
  readonly msg?: string;
  readonly data?: unknown;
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

/**
 * Invokes a Suno edge function and returns its parsed envelope. Throws
 * {@link ApiError} for transport failures (non-2xx) and for application
 * failures signalled by a non-200 `code`.
 */
async function invokeSuno(
  name: string,
  body: Record<string, unknown>,
  code: string,
): Promise<SunoEnvelope> {
  // `@supabase/functions-js` types the failure branch's `error` as `any`, which
  // trips no-unsafe-assignment on destructure. Narrow the response to a clean
  // shape so downstream handling stays fully type-safe.
  const { data, error, response } = (await supabase.functions.invoke<SunoEnvelope>(name, {
    body,
  })) as { data: SunoEnvelope | null; error: unknown; response?: Response };

  if (error !== null) {
    throw await toEdgeFunctionError(error, response, code);
  }

  if (data === null) {
    throw new ApiError("No response was returned. Try again.", "empty_result");
  }

  if (data.code !== 200) {
    const message =
      typeof data.msg === "string" && data.msg !== "" ? data.msg : "Suno request failed.";
    throw new ApiError(message, code);
  }

  return data;
}

/** Reads a non-empty string task id out of an envelope's `data`, or null. */
function extractTaskId(data: unknown): string | null {
  if (typeof data !== "object" || data === null || !("taskId" in data)) {
    return null;
  }
  const value = (data as { taskId: unknown }).taskId;
  return typeof value === "string" && value !== "" ? value : null;
}

/**
 * Starts a music generation job via `generate-suno-music`. Throws
 * {@link ApiError} on any failure (edge error, non-200 code, missing task id).
 */
export async function generateMusic(input: MusicInput): Promise<MusicJob> {
  const body: Record<string, unknown> = {
    prompt: input.customMode ? input.lyrics.trim() : input.prompt.trim(),
    customMode: input.customMode,
    instrumental: input.instrumental,
    model: MUSIC_MODEL,
  };
  if (input.customMode) {
    body.style = input.style.trim();
    const title = input.title.trim();
    if (title !== "") {
      body.title = title;
    }
  }

  const data = await invokeSuno(GENERATE_MUSIC_FUNCTION, body, "generate_music_error");
  const taskId = extractTaskId(data.data);
  if (taskId === null) {
    throw new ApiError("No task was returned. Try again.", "empty_result");
  }
  return { taskId };
}

/**
 * Starts a lyrics generation job via `generate-suno-lyrics`. Throws
 * {@link ApiError} on any failure (edge error, non-200 code, missing task id).
 */
export async function generateLyrics(input: LyricsInput): Promise<LyricsJob> {
  const data = await invokeSuno(
    GENERATE_LYRICS_FUNCTION,
    { prompt: input.prompt.trim() },
    "generate_lyrics_error",
  );
  const taskId = extractTaskId(data.data);
  if (taskId === null) {
    throw new ApiError("No task was returned. Try again.", "empty_result");
  }
  return { taskId };
}

/** Coerces an unknown value to a finite number, defaulting to 0. */
function toNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

/** Coerces an unknown value to a string, defaulting to "". */
function toStringOr(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

/** Maps one raw provider track object into a normalized {@link SunoTrack}. */
function mapTrack(raw: unknown): SunoTrack | null {
  if (typeof raw !== "object" || raw === null) {
    return null;
  }
  const record = raw as Record<string, unknown>;
  const audioUrl = toStringOr(record.audioUrl) || toStringOr(record.streamAudioUrl);
  if (audioUrl === "") {
    return null;
  }
  return {
    audioUrl,
    imageUrl: toStringOr(record.imageUrl),
    title: toStringOr(record.title, "Untitled"),
    duration: toNumber(record.duration),
  };
}

const KNOWN_STATUSES: readonly SunoStatus[] = [
  "PENDING",
  "TEXT_SUCCESS",
  "FIRST_SUCCESS",
  "SUCCESS",
  "FAILED",
];

/** Narrows a raw status string to a known {@link SunoStatus} (unknown → FAILED). */
function normalizeStatus(raw: unknown): SunoStatus {
  return typeof raw === "string" && (KNOWN_STATUSES as readonly string[]).includes(raw)
    ? (raw as SunoStatus)
    : "FAILED";
}

/**
 * Polls the status of a Suno task via `check-suno-status`. Returns the current
 * status, any tracks produced so far, and generated lyrics text (for lyrics
 * tasks). Throws {@link ApiError} on any failure (edge error, non-200 code).
 */
export async function checkSunoStatus(taskId: string): Promise<SunoStatusResult> {
  const data = await invokeSuno(CHECK_STATUS_FUNCTION, { taskId }, "check_status_error");

  const inner =
    typeof data.data === "object" && data.data !== null
      ? (data.data as Record<string, unknown>)
      : {};
  const response =
    typeof inner.response === "object" && inner.response !== null
      ? (inner.response as Record<string, unknown>)
      : {};

  const rawTracks = Array.isArray(response.sunoData) ? response.sunoData : [];
  const tracks: SunoTrack[] = [];
  for (const raw of rawTracks) {
    const track = mapTrack(raw);
    if (track !== null) {
      tracks.push(track);
    }
  }

  return {
    status: normalizeStatus(inner.status),
    tracks,
    lyrics: toStringOr(response.text),
  };
}
