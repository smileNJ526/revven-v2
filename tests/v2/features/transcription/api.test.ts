/**
 * @file Tests (transcription): service functions — edge-function calls and DB persistence.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: `@/shared/supabase`. Edge-function failures
 * are modelled after real `@supabase/functions-js` semantics — non-2xx sets
 * `data: null`, `error`, and the raw response on `response.json()`.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import {
  deleteTranscription,
  listTranscriptions,
  saveTranscription,
  transcribeAudio,
  translateText,
  type SaveTranscriptionInput,
  type TranscribeInput,
  type TranslateInput,
} from "@/v2/features/transcription/api";

// ---------------------------------------------------------------------------
// Supabase mock
// ---------------------------------------------------------------------------

interface MockState {
  invokeData: unknown;
  invokeError: unknown;
  invokeResponse: { json: () => Promise<unknown> } | undefined;
  dbData: unknown;
  dbError: { message: string; code: string } | null;
  dbSingleData: unknown;
  dbSingleError: { message: string; code: string } | null;
}

const db = vi.hoisted((): MockState => ({
  invokeData: null,
  invokeError: null,
  invokeResponse: undefined,
  dbData: null,
  dbError: null,
  dbSingleData: null,
  dbSingleError: null,
}));

vi.mock("@/shared/supabase", () => ({
  supabase: {
    functions: {
      invoke: (_name: string, _opts: unknown) =>
        Promise.resolve({
          data: db.invokeData,
          error: db.invokeError,
          response: db.invokeResponse,
        }),
    },
    from: (_table: string) => ({
      insert: (_row: unknown) => ({
        select: (_cols: string) => ({
          single: () =>
            Promise.resolve({ data: db.dbSingleData, error: db.dbSingleError }),
        }),
      }),
      select: (_cols: string) => ({
        eq: (_col: string, _val: unknown) => ({
          order: (_col2: string, _opts: unknown) =>
            Promise.resolve({ data: db.dbData, error: db.dbError }),
          // For delete: no further chaining needed
        }),
      }),
      delete: () => ({
        eq: (_col: string, _val: unknown) =>
          Promise.resolve({ data: null, error: db.dbError }),
      }),
    }),
  },
}));

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const transcribeInput: TranscribeInput = {
  audio: "base64string",
  mimeType: "audio/webm",
  fileName: "recording.webm",
  formatMode: "smart",
};

const translateInput: TranslateInput = {
  text: "Hello world",
  targetLanguage: "Spanish",
};

const saveInput: SaveTranscriptionInput = {
  userId: "user-123",
  title: "recording.webm",
  transcript: "Hello world",
  formatMode: "smart",
};

const savedRow = {
  id: "row-1",
  user_id: "user-123",
  title: "recording.webm",
  transcript: "Hello world",
  translated_text: null,
  target_language: null,
  format_mode: "smart",
  created_at: "2026-01-01T00:00:00.000Z",
};

// ---------------------------------------------------------------------------
// transcribeAudio
// ---------------------------------------------------------------------------

describe("transcribeAudio", () => {
  beforeEach(() => {
    db.invokeData = { text: "Hello world" };
    db.invokeError = null;
    db.invokeResponse = undefined;
  });

  it("returns the transcript text on success", async () => {
    const result = await transcribeAudio(transcribeInput);
    expect(result).toBe("Hello world");
  });

  it("returns the no-speech notice when text is empty", async () => {
    db.invokeData = { text: "" };
    const result = await transcribeAudio(transcribeInput);
    expect(result).toContain("No speech detected");
  });

  it("throws ApiError with edge-function body error message on non-2xx", async () => {
    db.invokeData = null;
    db.invokeError = new Error("Edge Function returned a non-2xx status code");
    db.invokeResponse = {
      json: () => Promise.resolve({ error: "This feature requires Elite tier or higher" }),
    };
    await expect(transcribeAudio(transcribeInput)).rejects.toMatchObject({
      message: "This feature requires Elite tier or higher",
      code: "edge_function_error",
    });
  });

  it("throws ApiError when data.text is not a string", async () => {
    db.invokeData = { text: 42 };
    await expect(transcribeAudio(transcribeInput)).rejects.toBeInstanceOf(ApiError);
  });

  it("falls back to library error when response body has no error key", async () => {
    db.invokeData = null;
    db.invokeError = new Error("boom");
    db.invokeResponse = { json: () => Promise.resolve({}) };
    await expect(transcribeAudio(transcribeInput)).rejects.toMatchObject({ message: "boom" });
  });

  it("normalizes a network error (no response) to ApiError", async () => {
    db.invokeData = null;
    db.invokeError = new Error("network down");
    db.invokeResponse = undefined;
    await expect(transcribeAudio(transcribeInput)).rejects.toBeInstanceOf(ApiError);
  });
});

// ---------------------------------------------------------------------------
// translateText
// ---------------------------------------------------------------------------

describe("translateText", () => {
  beforeEach(() => {
    db.invokeData = { translatedText: "Hola mundo" };
    db.invokeError = null;
    db.invokeResponse = undefined;
  });

  it("returns the translated text on success", async () => {
    const result = await translateText(translateInput);
    expect(result).toBe("Hola mundo");
  });

  it("surfaces rate-limit message from non-2xx body", async () => {
    db.invokeData = null;
    db.invokeError = new Error("non-2xx");
    db.invokeResponse = {
      json: () => Promise.resolve({ error: "Rate limit exceeded, please try again later." }),
    };
    await expect(translateText(translateInput)).rejects.toMatchObject({
      message: "Rate limit exceeded, please try again later.",
    });
  });

  it("throws ApiError when translatedText is missing", async () => {
    db.invokeData = {};
    await expect(translateText(translateInput)).rejects.toBeInstanceOf(ApiError);
  });
});

// ---------------------------------------------------------------------------
// saveTranscription
// ---------------------------------------------------------------------------

describe("saveTranscription", () => {
  beforeEach(() => {
    db.dbSingleData = savedRow;
    db.dbSingleError = null;
  });

  it("returns the saved row on success", async () => {
    const result = await saveTranscription(saveInput);
    expect(result).toMatchObject({ id: "row-1", transcript: "Hello world" });
  });

  it("throws ApiError on database error", async () => {
    db.dbSingleError = { message: "permission denied", code: "42501" };
    await expect(saveTranscription(saveInput)).rejects.toBeInstanceOf(ApiError);
  });
});

// ---------------------------------------------------------------------------
// listTranscriptions
// ---------------------------------------------------------------------------

describe("listTranscriptions", () => {
  beforeEach(() => {
    db.dbData = [savedRow];
    db.dbError = null;
  });

  it("returns the list of transcriptions", async () => {
    const result = await listTranscriptions("user-123");
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ id: "row-1" });
  });

  it("returns an empty array when data is null", async () => {
    db.dbData = null;
    const result = await listTranscriptions("user-123");
    expect(result).toEqual([]);
  });

  it("throws ApiError on database error", async () => {
    db.dbError = { message: "connection error", code: "08000" };
    await expect(listTranscriptions("user-123")).rejects.toBeInstanceOf(ApiError);
  });
});

// ---------------------------------------------------------------------------
// deleteTranscription
// ---------------------------------------------------------------------------

describe("deleteTranscription", () => {
  beforeEach(() => {
    db.dbError = null;
  });

  it("resolves without a value on success", async () => {
    await expect(deleteTranscription("row-1")).resolves.toBeUndefined();
  });

  it("throws ApiError on database error", async () => {
    db.dbError = { message: "not found", code: "PGRST116" };
    await expect(deleteTranscription("row-1")).rejects.toBeInstanceOf(ApiError);
  });
});
