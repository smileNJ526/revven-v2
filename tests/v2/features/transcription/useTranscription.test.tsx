/**
 * @file Tests (transcription): React Query hooks.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the transcription service module.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import { createTestQueryClient } from "@tests/v2/utils";
import {
  transcriptionKeys,
  useDeleteTranscription,
  useSaveTranscription,
  useTranscribeAudio,
  useTranscriptions,
  useTranslateText,
} from "@/v2/features/transcription/useTranscription";
import type {
  SaveTranscriptionInput,
  TranscribeInput,
  TranslateInput,
  TranscriptionRow,
} from "@/v2/features/transcription/api";

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

const mockTranscribeAudio = vi.hoisted(() => vi.fn<(i: TranscribeInput) => Promise<string>>());
const mockTranslateText = vi.hoisted(() => vi.fn<(i: TranslateInput) => Promise<string>>());
const mockSaveTranscription = vi.hoisted(
  () => vi.fn<(i: SaveTranscriptionInput) => Promise<TranscriptionRow>>(),
);
const mockListTranscriptions = vi.hoisted(
  () => vi.fn<(userId: string) => Promise<TranscriptionRow[]>>(),
);
const mockDeleteTranscription = vi.hoisted(() => vi.fn<(id: string) => Promise<void>>());

vi.mock("@/v2/features/transcription/api", () => ({
  transcribeAudio: mockTranscribeAudio,
  translateText: mockTranslateText,
  saveTranscription: mockSaveTranscription,
  listTranscriptions: mockListTranscriptions,
  deleteTranscription: mockDeleteTranscription,
}));

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeWrapper(qc: ReturnType<typeof createTestQueryClient>) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
  };
}

const savedRow: TranscriptionRow = {
  id: "row-1",
  user_id: "user-123",
  title: "test",
  transcript: "Hello",
  translated_text: null,
  target_language: null,
  format_mode: "smart",
  created_at: "2026-01-01T00:00:00.000Z",
};

const transcribeInput: TranscribeInput = {
  audio: "b64",
  mimeType: "audio/webm",
  fileName: "rec.webm",
  formatMode: "smart",
};

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("transcriptionKeys", () => {
  it("uses the v2 namespace and stable shapes", () => {
    expect(transcriptionKeys.root).toEqual(["v2", "transcription"]);
    expect(transcriptionKeys.list("uid")).toEqual(["v2", "transcription", "list", "uid"]);
    expect(transcriptionKeys.transcribe).toEqual(["v2", "transcription", "transcribe"]);
    expect(transcriptionKeys.translate).toEqual(["v2", "transcription", "translate"]);
    expect(transcriptionKeys.save).toEqual(["v2", "transcription", "save"]);
    expect(transcriptionKeys.delete).toEqual(["v2", "transcription", "delete"]);
  });
});

describe("useTranscribeAudio", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns the transcript string on success", async () => {
    mockTranscribeAudio.mockResolvedValue("Hello world");
    const qc = createTestQueryClient();
    const { result } = renderHook(() => useTranscribeAudio(), { wrapper: makeWrapper(qc) });

    result.current.mutate(transcribeInput);

    await waitFor(() => { expect(result.current.isSuccess).toBe(true); });
    expect(result.current.data).toBe("Hello world");
  });

  it("surfaces service failures as ApiError", async () => {
    mockTranscribeAudio.mockRejectedValue(new ApiError("edge error", "edge_function_error"));
    const qc = createTestQueryClient();
    const { result } = renderHook(() => useTranscribeAudio(), { wrapper: makeWrapper(qc) });

    result.current.mutate(transcribeInput);

    await waitFor(() => { expect(result.current.isError).toBe(true); });
    expect(result.current.error).toBeInstanceOf(ApiError);
  });
});

describe("useTranslateText", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns the translated string on success", async () => {
    mockTranslateText.mockResolvedValue("Hola mundo");
    const qc = createTestQueryClient();
    const { result } = renderHook(() => useTranslateText(), { wrapper: makeWrapper(qc) });

    result.current.mutate({ text: "Hello", targetLanguage: "Spanish" });

    await waitFor(() => { expect(result.current.isSuccess).toBe(true); });
    expect(result.current.data).toBe("Hola mundo");
  });
});

describe("useSaveTranscription", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns the saved row and invalidates the list query on success", async () => {
    mockSaveTranscription.mockResolvedValue(savedRow);
    const qc = createTestQueryClient();
    const invalidateSpy = vi.spyOn(qc, "invalidateQueries");
    const { result } = renderHook(() => useSaveTranscription(), { wrapper: makeWrapper(qc) });

    result.current.mutate({
      userId: "user-123",
      title: "test",
      transcript: "Hello",
      formatMode: "smart",
    });

    await waitFor(() => { expect(result.current.isSuccess).toBe(true); });
    expect(result.current.data).toMatchObject({ id: "row-1" });
    expect(invalidateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        queryKey: transcriptionKeys.list("user-123"),
      }),
    );
  });
});

describe("useDeleteTranscription", () => {
  beforeEach(() => vi.clearAllMocks());

  it("resolves successfully and invalidates the list query", async () => {
    mockDeleteTranscription.mockResolvedValue(undefined);
    const qc = createTestQueryClient();
    const invalidateSpy = vi.spyOn(qc, "invalidateQueries");
    const { result } = renderHook(() => useDeleteTranscription("user-123"), {
      wrapper: makeWrapper(qc),
    });

    result.current.mutate("row-1");

    await waitFor(() => { expect(result.current.isSuccess).toBe(true); });
    expect(invalidateSpy).toHaveBeenCalledWith(
      expect.objectContaining({ queryKey: transcriptionKeys.list("user-123") }),
    );
  });
});

describe("useTranscriptions", () => {
  beforeEach(() => vi.clearAllMocks());

  it("fetches and returns the list when userId is provided", async () => {
    mockListTranscriptions.mockResolvedValue([savedRow]);
    const qc = createTestQueryClient();
    const { result } = renderHook(() => useTranscriptions("user-123"), {
      wrapper: makeWrapper(qc),
    });

    await waitFor(() => { expect(result.current.isSuccess).toBe(true); });
    expect(result.current.data).toHaveLength(1);
    expect(mockListTranscriptions).toHaveBeenCalledWith("user-123");
  });

  it("does not fetch when userId is undefined (skipToken)", () => {
    const qc = createTestQueryClient();
    const { result } = renderHook(() => useTranscriptions(undefined), {
      wrapper: makeWrapper(qc),
    });

    expect(result.current.fetchStatus).toBe("idle");
    expect(mockListTranscriptions).not.toHaveBeenCalled();
  });
});
