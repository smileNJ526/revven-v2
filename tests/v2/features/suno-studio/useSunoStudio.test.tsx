/**
 * @file Tests (suno-studio): the React Query bindings — mutations + polling.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks the sibling service (`./api` via the resolved alias) so the hooks,
 * React Query, and key registry run for real.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  LyricsInput,
  LyricsJob,
  MusicInput,
  MusicJob,
  SunoStatusResult,
} from "@/v2/features/suno-studio/api";
import {
  sunoStudioKeys,
  useGenerateLyrics,
  useGenerateMusic,
  useSunoStatus,
} from "@/v2/features/suno-studio/useSunoStudio";
import { createTestQueryClient } from "@tests/v2/utils";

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

function wrapper({ children }: { children: ReactNode }): ReactElement {
  const client = createTestQueryClient();
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const musicInput: MusicInput = {
  prompt: "a jazz track",
  customMode: false,
  instrumental: false,
  lyrics: "",
  style: "",
  title: "",
};

describe("useSunoStudio hooks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("exposes namespaced keys", () => {
    expect(sunoStudioKeys.root).toEqual(["v2", "sunoStudio"]);
    expect(sunoStudioKeys.status("abc")).toEqual(["v2", "sunoStudio", "status", "abc"]);
  });

  it("useGenerateMusic resolves with the job", async () => {
    mocks.generateMusic.mockResolvedValue({ taskId: "task-1" });
    const { result } = renderHook(() => useGenerateMusic(), { wrapper });

    result.current.mutate(musicInput);

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toEqual({ taskId: "task-1" });
    expect(mocks.generateMusic).toHaveBeenCalledWith(musicInput);
  });

  it("useGenerateLyrics resolves with the job", async () => {
    mocks.generateLyrics.mockResolvedValue({ taskId: "task-2" });
    const { result } = renderHook(() => useGenerateLyrics(), { wrapper });

    result.current.mutate({ prompt: "a love song" });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toEqual({ taskId: "task-2" });
  });

  it("useSunoStatus is idle when taskId is null", () => {
    const { result } = renderHook(() => useSunoStatus(null), { wrapper });
    expect(result.current.fetchStatus).toBe("idle");
    expect(mocks.checkSunoStatus).not.toHaveBeenCalled();
  });

  it("useSunoStatus fetches when a taskId is provided", async () => {
    mocks.checkSunoStatus.mockResolvedValue({ status: "SUCCESS", tracks: [], lyrics: "hi" });
    const { result } = renderHook(() => useSunoStatus("task-3"), { wrapper });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toEqual({ status: "SUCCESS", tracks: [], lyrics: "hi" });
    expect(mocks.checkSunoStatus).toHaveBeenCalledWith("task-3");
  });
});
