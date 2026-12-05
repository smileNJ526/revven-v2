/**
 * @file Tests: Avatar Video page — idle/loading/success/error orchestration and
 *   the upload + poll lifecycle.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks one layer down: the auth facade + the SERVICE (upload/submit/status).
 * The hooks, React Query, and the presentational form/result run for real.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import type {
  AvatarInput,
  AvatarJob,
  AvatarStatus,
} from "@/v2/features/avatar-video/api";
import {
  makeAuthState,
  makeUser,
  renderWithProviders,
  type AuthStateFixture,
} from "@tests/v2/utils";
import { AvatarVideoPage } from "@/v2/pages/AvatarVideoPage";

const mockUseAuth = vi.hoisted(() => vi.fn<() => AuthStateFixture>());
const mockUpload = vi.hoisted(() =>
  vi.fn<(userId: string, file: File, kind: string) => Promise<string>>(),
);
const mockSubmit = vi.hoisted(() => vi.fn<(input: AvatarInput) => Promise<AvatarJob>>());
const mockStatus = vi.hoisted(() => vi.fn<(job: AvatarJob) => Promise<AvatarStatus>>());
const notifyMocks = vi.hoisted(() => ({
  success: vi.fn(),
  danger: vi.fn(),
  info: vi.fn(),
  warning: vi.fn(),
}));

vi.mock("@/shared/auth", () => ({ useAuth: mockUseAuth }));

vi.mock("@/v2/features/avatar-video/api", () => ({
  uploadAsset: mockUpload,
  submitAvatarVideo: mockSubmit,
  checkAvatarVideoStatus: mockStatus,
}));

vi.mock("@/v2/components/notifications/notify", () => ({ notify: notifyMocks }));

const job: AvatarJob = { requestId: "req-1", responseUrl: null, statusUrl: null };

async function uploadPortrait(): Promise<void> {
  const file = new File(["x"], "portrait.png", { type: "image/png" });
  await userEvent.upload(screen.getByLabelText(/portrait photo/i), file);
}

async function fillAndGenerate(): Promise<void> {
  await uploadPortrait();
  await waitFor(() => {
    expect(screen.getByText(/portrait ready/i)).toBeInTheDocument();
  });
  await userEvent.type(screen.getByLabelText(/script/i), "Hello world");
  await userEvent.click(screen.getByRole("button", { name: /generate avatar video/i }));
}

describe("AvatarVideoPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue(makeAuthState({ user: makeUser({ id: "user-1" }) }));
    mockUpload.mockResolvedValue("https://cdn/avatar.png");
  });

  it("shows the idle placeholder before any generation", () => {
    renderWithProviders(<AvatarVideoPage />);
    expect(screen.getByText(/your avatar video will appear here/i)).toBeInTheDocument();
  });

  it("submits a job and renders the video once polling completes", async () => {
    mockSubmit.mockResolvedValue(job);
    mockStatus.mockResolvedValue({
      kind: "completed",
      videoUrl: "https://cdn/video.mp4",
      message: null,
    });
    renderWithProviders(<AvatarVideoPage />);

    await fillAndGenerate();

    expect(await screen.findByLabelText(/generated avatar video/i)).toHaveAttribute(
      "src",
      "https://cdn/video.mp4",
    );
    expect(mockSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ imageUrl: "https://cdn/avatar.png", prompt: "Hello world" }),
    );
  });

  it("surfaces a submit error and retries on demand", async () => {
    mockSubmit.mockRejectedValueOnce(new ApiError("Provider is overloaded.", "generate_avatar_error"));
    renderWithProviders(<AvatarVideoPage />);

    await fillAndGenerate();

    expect(await screen.findByText(/provider is overloaded/i)).toBeInTheDocument();
    expect(mockSubmit).toHaveBeenCalledTimes(1);

    mockSubmit.mockResolvedValue(job);
    mockStatus.mockResolvedValue({
      kind: "completed",
      videoUrl: "https://cdn/video.mp4",
      message: null,
    });
    await userEvent.click(screen.getByRole("button", { name: /retry/i }));

    await waitFor(() => {
      expect(mockSubmit).toHaveBeenCalledTimes(2);
    });
    expect(await screen.findByLabelText(/generated avatar video/i)).toBeInTheDocument();
  });
});
