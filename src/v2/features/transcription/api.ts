/**
 * @file Transcription service: calls the transcribe-audio and translate-text
 *   edge functions and reads/writes the `transcriptions` table.
 * @layer feature:transcription (api)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * The ONLY module in this feature slice that touches `@/shared/supabase`.
 * Every failure (edge-function error, PostgREST error, network error) is
 * normalized to {@link ApiError} so callers narrow with one `instanceof` check.
 */
import { supabase, type Tables } from "@/shared/supabase";
import { ApiError, toApiError } from "@/v2/api/errors";
import type { FormatMode } from "./types";

// ---------------------------------------------------------------------------
// Shared types
// ---------------------------------------------------------------------------

/** The persisted subset of a `transcriptions` row the v2 UI consumes. */
export type TranscriptionRow = Pick<
  Tables<"transcriptions">,
  | "id"
  | "user_id"
  | "title"
  | "transcript"
  | "translated_text"
  | "target_language"
  | "format_mode"
  | "created_at"
>;

/** Input for a single audio-transcription call. */
export interface TranscribeInput {
  /** Base-64 encoded audio data (no data-URL prefix). */
  readonly audio: string;
  /** MIME type of the audio, e.g. "audio/webm". */
  readonly mimeType: string;
  /** Original file name, used by the edge function for format detection. */
  readonly fileName: string;
  /** Post-processing style applied server-side. */
  readonly formatMode: FormatMode;
}

/** Input for a translation call. */
export interface TranslateInput {
  /** Source text to translate (the transcript). */
  readonly text: string;
  /** Target language name, e.g. "Spanish". */
  readonly targetLanguage: string;
}

/** Input for persisting a completed transcription. */
export interface SaveTranscriptionInput {
  /** Authenticated user id. */
  readonly userId: string;
  /** Display title — typically the file name or "Recording". */
  readonly title: string;
  /** Full transcript text. */
  readonly transcript: string;
  /** Translated text, if the user translated after transcribing. */
  readonly translatedText?: string;
  /** Language used for translation (required when `translatedText` is set). */
  readonly targetLanguage?: string;
  /** Format mode that produced the transcript. */
  readonly formatMode: FormatMode;
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

const TRANSCRIBE_FUNCTION = "transcribe-audio";
const TRANSLATE_FUNCTION = "translate-text";
const TRANSCRIPTIONS_COLUMNS =
  "id, user_id, title, transcript, translated_text, target_language, format_mode, created_at";

/**
 * Pulls a non-empty `error` string out of a parsed JSON body, if present.
 * Used to surface human-readable messages from non-2xx edge-function responses.
 */
function extractBodyError(body: unknown): string | null {
  if (typeof body !== "object" || body === null || !("error" in body)) {
    return null;
  }
  const value = (body as { error: unknown }).error;
  return typeof value === "string" && value !== "" ? value : null;
}

/**
 * Converts a failed edge-function invocation into an {@link ApiError}.
 * On a non-2xx response, `@supabase/functions-js` sets `data: null`,
 * `error`, and attaches the raw {@link Response} on `response`. We read the
 * body first to surface a human-readable reason; falling back to `toApiError`
 * for network errors or unreadable bodies.
 */
async function toEdgeFunctionError(
  error: unknown,
  response: Response | undefined,
): Promise<ApiError> {
  if (response !== undefined) {
    try {
      const body: unknown = await response.json();
      const message = extractBodyError(body);
      if (message !== null) {
        return new ApiError(message, "edge_function_error");
      }
    } catch {
      // Body missing or not valid JSON — fall through.
    }
  }
  return toApiError(error);
}

// ---------------------------------------------------------------------------
// Edge-function calls
// ---------------------------------------------------------------------------

/**
 * Calls the `transcribe-audio` edge function with the supplied base-64 audio.
 *
 * @returns The transcript text (may be a "no speech detected" notice).
 * @throws {ApiError} On any network or edge-function failure.
 */
export async function transcribeAudio(input: TranscribeInput): Promise<string> {
  const { data, error, response } = (await supabase.functions.invoke<{
    text: string;
  }>(TRANSCRIBE_FUNCTION, {
    body: {
      audio: input.audio,
      mimeType: input.mimeType,
      fileName: input.fileName,
      formatMode: input.formatMode,
    },
  })) as {
    data: { text: string } | null;
    error: unknown;
    response?: Response;
  };

  if (error !== null) {
    throw await toEdgeFunctionError(error, response);
  }
  if (data === null || typeof data.text !== "string") {
    throw new ApiError("No transcription returned from the server.", "empty_response");
  }
  if (data.text.trim().length === 0) {
    return "(No speech detected — this may be an instrumental track or the audio quality is too low for transcription.)";
  }
  return data.text;
}

/**
 * Calls the `translate-text` edge function.
 *
 * @returns The translated text string.
 * @throws {ApiError} On any network, rate-limit, or edge-function failure.
 */
export async function translateText(input: TranslateInput): Promise<string> {
  const { data, error, response } = (await supabase.functions.invoke<{
    translatedText: string;
  }>(TRANSLATE_FUNCTION, {
    body: {
      text: input.text,
      targetLanguage: input.targetLanguage,
    },
  })) as {
    data: { translatedText: string } | null;
    error: unknown;
    response?: Response;
  };

  if (error !== null) {
    throw await toEdgeFunctionError(error, response);
  }
  if (data === null || typeof data.translatedText !== "string") {
    throw new ApiError("No translation returned from the server.", "empty_response");
  }
  return data.translatedText;
}

// ---------------------------------------------------------------------------
// Persistence
// ---------------------------------------------------------------------------

/**
 * Inserts a new transcription row for the authenticated user.
 *
 * @returns The full saved row.
 * @throws {ApiError} On any PostgREST/network failure.
 */
export async function saveTranscription(
  input: SaveTranscriptionInput,
): Promise<TranscriptionRow> {
  const { data, error } = await supabase
    .from("transcriptions")
    .insert({
      user_id: input.userId,
      title: input.title,
      transcript: input.transcript,
      translated_text: input.translatedText ?? null,
      target_language: input.targetLanguage ?? null,
      format_mode: input.formatMode,
    })
    .select(TRANSCRIPTIONS_COLUMNS)
    .single();

  if (error) {
    throw toApiError(error);
  }
  return data;
}

/**
 * Lists all transcriptions belonging to `userId`, newest first.
 *
 * @throws {ApiError} On any PostgREST/network failure.
 */
export async function listTranscriptions(userId: string): Promise<TranscriptionRow[]> {
  const { data, error } = await supabase
    .from("transcriptions")
    .select(TRANSCRIPTIONS_COLUMNS)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    throw toApiError(error);
  }
  // Supabase may return null data even on success (no rows); fall back to [].
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
  return data ?? [];
}

/**
 * Permanently deletes a transcription row by id.
 *
 * @throws {ApiError} On any PostgREST/network failure.
 */
export async function deleteTranscription(id: string): Promise<void> {
  const { error } = await supabase.from("transcriptions").delete().eq("id", id);

  if (error) {
    throw toApiError(error);
  }
}
