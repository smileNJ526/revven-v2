/**
 * @file Tests: Suno Studio page — idle/loading/success/error orchestration for
 *   both the music and lyrics flows.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks one layer down: the SERVICE (generateMusic/generateLyrics/
 * checkSunoStatus). The hooks, React Query, and presentational form/result all
 * run for real.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import type {
  LyricsInput,
  LyricsJob,
  MusicInput,
  MusicJob,
  SunoStatusResult,
} from "@/v2/features/suno-studio/api";
import { SunoStudioPage } from "@/v2/pages/SunoStudioPage";
import { renderWithProviders } from "@tests/v2/utils";

const mocks = vi.hoisted(() => ({
  generateMusic: vi.fn<(input: MusicInput) => Promise<MusicJob>>(),
  generateLyrics: vi.fn<(input: LyricsInput) => Promise<LyricsJob>>(),
  checkSunoStatus: vi.fn<(taskId: string) => Promise<SunoStatusResult>>(),
}));

vi.mock("@/v2/features/suno-studio/api", () => ({
  generateMusic: mocks.generateMusic,
  generateLyrics: mocks.generateLyrics,
  checkSunoStatus: mocks.checkSunoStatus,
}));

const successStatus: SunoStatusResult = {
  status: "SUCCESS",
  tracks: [
    { audioUrl: "https://cdn/a.mp3", imageUrl: "", title: "My Track", duration: 120 },
  ],
  lyrics: "",
};

describe("SunoStudioPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows the idle placeholder before any generation", () => {
    renderWithProviders(<SunoStudioPage />);
    expect(screen.getByText(/your tracks will appear here/i)).toBeInTheDocument();
  });

  it("renders the generated track after a successful run", async () => {
    mocks.generateMusic.mockResolvedValue({ taskId: "task-1" });
    mocks.checkSunoStatus.mockResolvedValue(successStatus);
    renderWithProviders(<SunoStudioPage />);

    await userEvent.type(screen.getByLabelText(/music description/i), "a jazz track");
    await userEvent.click(screen.getByRole("button", { name: /generate music/i }));

    expect(await screen.findByText("My Track")).toBeInTheDocument();
    expect(mocks.generateMusic).toHaveBeenCalledWith(
      expect.objectContaining({ prompt: "a jazz track" }),
    );
  });

  it("surfaces a clear error message and retries on demand", async () => {
    mocks.generateMusic.mockRejectedValue(
      new ApiError("Music generation limit reached.", "generate_music_error"),
    );
    renderWithProviders(<SunoStudioPage />);

    await userEvent.type(screen.getByLabelText(/music description/i), "a jazz track");
    await userEvent.click(screen.getByRole("button", { name: /generate music/i }));

    expect(await screen.findByText(/music generation limit reached/i)).toBeInTheDocument();
    expect(mocks.generateMusic).toHaveBeenCalledTimes(1);

    mocks.generateMusic.mockResolvedValue({ taskId: "task-1" });
    mocks.checkSunoStatus.mockResolvedValue(successStatus);
    await userEvent.click(screen.getByRole("button", { name: /retry/i }));

    await waitFor(() => {
      expect(mocks.generateMusic).toHaveBeenCalledTimes(2);
    });
    expect(await screen.findByText("My Track")).toBeInTheDocument();
  });

  it("generates lyrics in lyrics mode", async () => {
    mocks.generateLyrics.mockResolvedValue({ taskId: "task-2" });
    mocks.checkSunoStatus.mockResolvedValue({ status: "SUCCESS", tracks: [], lyrics: "la la la" });
    renderWithProviders(<SunoStudioPage />);

    await userEvent.click(screen.getByRole("tab", { name: /lyrics/i }));
    await userEvent.type(screen.getByLabelText(/lyrics description/i), "a love song");
    await userEvent.click(screen.getByRole("button", { name: /generate lyrics/i }));

    expect(await screen.findByText("la la la")).toBeInTheDocument();
    expect(mocks.generateLyrics).toHaveBeenCalledWith({ prompt: "a love song" });
  });
});
