/**
 * @file Tests (transcription): TranscriptionPage — orchestration of idle/loading/success/error.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks one layer down: the transcription service module. The hooks, React
 * Query, and presentational components all run for real.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import { renderWithProviders } from "@tests/v2/utils";
import { TranscriptionPage } from "@/v2/pages/TranscriptionPage";
import type {
  SaveTranscriptionInput,
  TranscribeInput,
  TranslateInput,
  TranscriptionRow,
} from "@/v2/features/transcription/api";

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

const mockUser = { id: "user-123", email: "test@example.com" };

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

vi.mock("@/shared/auth", () => ({
  useAuth: () => ({ user: mockUser, session: null, loading: false }),
}));

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const savedRows: TranscriptionRow[] = [
  {
    id: "row-1",
    user_id: "user-123",
    title: "Interview.mp3",
    transcript: "Hello world",
    translated_text: null,
    target_language: null,
    format_mode: "smart",
    created_at: "2026-01-15T10:00:00.000Z",
  },
];

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("TranscriptionPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockListTranscriptions.mockResolvedValue([]);
  });

  it("renders the page header and source card", () => {
    renderWithProviders(<TranscriptionPage />);
    expect(screen.getByRole("heading", { name: /^transcription$/i, level: 1 })).toBeInTheDocument();
    expect(screen.getByTestId("source-card")).toBeInTheDocument();
  });

  it("shows the transcript after a successful transcription", async () => {
    mockTranscribeAudio.mockResolvedValue("Hello world");
    renderWithProviders(<TranscriptionPage />);

    // Enter a URL and trigger transcription using the URL tab
    await userEvent.click(screen.getByRole("tab", { name: /url/i }));

    // Use global fetch mock — set window.fetch for URL tab
    const mockFetch = vi.fn().mockResolvedValue({
      blob: () =>
        Promise.resolve(new Blob(["data"], { type: "audio/mpeg" })),
    });
    vi.stubGlobal("fetch", mockFetch);

    await userEvent.type(screen.getByLabelText(/direct audio url/i), "https://example.com/a.mp3");
    await userEvent.click(screen.getByRole("button", { name: /transcribe url/i }));

    expect(await screen.findByDisplayValue("Hello world")).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it("shows the saved list after transcription is loaded", async () => {
    mockListTranscriptions.mockResolvedValue(savedRows);
    renderWithProviders(<TranscriptionPage />);

    await waitFor(() => {
      expect(screen.getByText("Interview.mp3")).toBeInTheDocument();
    });
  });

  it("shows the empty saved-list state initially", async () => {
    mockListTranscriptions.mockResolvedValue([]);
    renderWithProviders(<TranscriptionPage />);

    await waitFor(() => {
      expect(screen.getByTestId("saved-list-empty")).toBeInTheDocument();
    });
  });

  it("shows an error when the saved list fails to load", async () => {
    mockListTranscriptions.mockRejectedValue(
      new ApiError("Failed to load saved transcriptions.", "db_error"),
    );
    renderWithProviders(<TranscriptionPage />);

    await waitFor(() => {
      expect(screen.getByText(/failed to load saved transcriptions/i)).toBeInTheDocument();
    });
  });

  it("hides the Save button before any transcript is produced", () => {
    renderWithProviders(<TranscriptionPage />);
    expect(screen.queryByRole("button", { name: /save transcript/i })).not.toBeInTheDocument();
  });

  it("shows the transcript and save cards after a successful run via URL", async () => {
    mockTranscribeAudio.mockResolvedValue("Test transcript");
    mockListTranscriptions.mockResolvedValue([]);

    const mockFetch = vi.fn().mockResolvedValue({
      blob: () => Promise.resolve(new Blob(["d"], { type: "audio/mpeg" })),
    });
    vi.stubGlobal("fetch", mockFetch);

    renderWithProviders(<TranscriptionPage />);
    await userEvent.click(screen.getByRole("tab", { name: /url/i }));
    await userEvent.type(screen.getByLabelText(/direct audio url/i), "https://x.com/file.mp3");
    await userEvent.click(screen.getByRole("button", { name: /transcribe url/i }));

    expect(await screen.findByDisplayValue("Test transcript")).toBeInTheDocument();
    expect(screen.getByTestId("translation-card")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /save transcript/i })).toBeInTheDocument();

    vi.unstubAllGlobals();
  });
});
