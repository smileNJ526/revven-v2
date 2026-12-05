/**
 * @file Tests (avatar-video): the React Query hooks — upload/submit mutations
 *   and the status poll query.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks one layer down: the sibling SERVICE (@/v2/features/avatar-video/api).
 * React Query runs for real.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  AvatarInput,
  AvatarJob,
  AvatarStatus,
} from "@/v2/features/avatar-video/api";
import {
  useAvatarVideoStatus,
  useSubmitAvatarVideo,
  useUploadAsset,
} from "@/v2/features/avatar-video/useAvatarVideo";
import { createTestQueryClient } from "@tests/v2/utils";

const mockUpload = vi.hoisted(() =>
  vi.fn<(userId: string, file: File, kind: string) => Promise<string>>(),
);
const mockSubmit = vi.hoisted(() => vi.fn<(input: AvatarInput) => Promise<AvatarJob>>());
const mockStatus = vi.hoisted(() => vi.fn<(job: AvatarJob) => Promise<AvatarStatus>>());

vi.mock("@/v2/features/avatar-video/api", () => ({
  uploadAsset: mockUpload,
  submitAvatarVideo: mockSubmit,
  checkAvatarVideoStatus: mockStatus,
}));

function wrapper({ children }: { children: ReactNode }): ReactElement {
  const client = createTestQueryClient();
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const input: AvatarInput = {
  imageUrl: "https://cdn/avatar.png",
  useAudio: false,
  prompt: "hi",
  voice: null,
  audioUrl: null,
  talkingStyle: "stable",
  resolution: "720p",
  aspectRatio: "16:9",
};

const job: AvatarJob = { requestId: "req-1", responseUrl: null, statusUrl: null };

describe("avatar-video hooks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("useUploadAsset returns the uploaded URL", async () => {
    mockUpload.mockResolvedValue("https://cdn/avatar.png");
    const { result } = renderHook(() => useUploadAsset(), { wrapper });

    const file = new File(["x"], "p.png", { type: "image/png" });
    result.current.mutate({ userId: "u1", file, kind: "avatar" });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toBe("https://cdn/avatar.png");
    expect(mockUpload).toHaveBeenCalledWith("u1", file, "avatar");
  });

  it("useSubmitAvatarVideo returns the job", async () => {
    mockSubmit.mockResolvedValue(job);
    const { result } = renderHook(() => useSubmitAvatarVideo(), { wrapper });

    result.current.mutate(input);

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toEqual(job);
  });

  it("useAvatarVideoStatus stays idle when job is null", () => {
    const { result } = renderHook(() => useAvatarVideoStatus(null, false), { wrapper });
    expect(result.current.fetchStatus).toBe("idle");
    expect(mockStatus).not.toHaveBeenCalled();
  });

  it("useAvatarVideoStatus polls when a job is provided", async () => {
    mockStatus.mockResolvedValue({ kind: "processing", videoUrl: null, message: "working" });
    const { result } = renderHook(() => useAvatarVideoStatus(job, false), { wrapper });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data?.kind).toBe("processing");
    expect(mockStatus).toHaveBeenCalledWith(job);
  });
});
