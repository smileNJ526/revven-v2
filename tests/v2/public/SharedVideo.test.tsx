/**
 * @file Tests (public page): `/shared-video/:slug` — player, metadata, MP4 download.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, @tests/*, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks the feature hooks + `sonner`; stubs `fetch` and `URL.createObjectURL`
 * for the blob download.
 */
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@tests/v2/utils";
import SharedVideo from "@/v2/public/SharedVideo";
import type { SharedVideo as SharedVideoRow } from "@/v2/features/share/api";

const hooks = vi.hoisted(() => ({ useSharedVideo: vi.fn(), useAffiliateReferrer: vi.fn() }));
vi.mock("@/v2/features/share/useShare", () => hooks);

const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast: toastMock }));

const videoFull: SharedVideoRow = {
  id: "v1",
  title: "My Clip",
  description: "desc",
  video_url: "http://vid/v.mp4",
  model_used: "veo",
  created_at: "2026-01-02T00:00:00Z",
  prompt_used: "a prompt",
  user_id: "owner-1",
};

const videoMinimal: SharedVideoRow = {
  ...videoFull,
  description: null,
  model_used: null,
  created_at: null,
  prompt_used: null,
};

function renderPage(): void {
  renderWithProviders(
    <HelmetProvider>
      <Routes>
        <Route path="/shared-video/:slug" element={<SharedVideo />} />
      </Routes>
    </HelmetProvider>,
    { route: "/shared-video/demo" },
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  hooks.useAffiliateReferrer.mockReturnValue(null);
  Object.defineProperty(URL, "createObjectURL", { value: vi.fn(() => "blob:url"), configurable: true });
  Object.defineProperty(URL, "revokeObjectURL", { value: vi.fn(), configurable: true });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("SharedVideo page", () => {
  it("shows the loading frame", () => {
    hooks.useSharedVideo.mockReturnValue({ data: undefined, isLoading: true });
    renderPage();
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("shows the not-found frame", () => {
    hooks.useSharedVideo.mockReturnValue({ data: null, isLoading: false });
    renderPage();
    expect(screen.getByRole("heading", { name: "Video not found" })).toBeInTheDocument();
  });

  it("renders the player and metadata", () => {
    hooks.useSharedVideo.mockReturnValue({ data: videoFull, isLoading: false });
    renderPage();
    expect(screen.getByRole("heading", { name: "My Clip" })).toBeInTheDocument();
    expect(screen.getByText("desc")).toBeInTheDocument();
    expect(screen.getByText("veo")).toBeInTheDocument();
    expect(screen.getByText("a prompt")).toBeInTheDocument();
    expect(document.querySelector("video")?.getAttribute("src")).toBe("http://vid/v.mp4");
  });

  it("downloads the MP4 via fetch + object URL", async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve({ ok: true, blob: () => Promise.resolve(new Blob(["x"])) }),
    );
    vi.stubGlobal("fetch", fetchMock);
    hooks.useSharedVideo.mockReturnValue({ data: videoFull, isLoading: false });
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /download mp4/i }));
    await waitFor(() => {
      expect(toastMock.success).toHaveBeenCalledWith("Video downloaded");
    });
    expect(fetchMock).toHaveBeenCalledWith("http://vid/v.mp4");
  });

  it("reports an error when the download response is not ok", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve({ ok: false, status: 404, blob: () => Promise.resolve(new Blob(["x"])) })),
    );
    hooks.useSharedVideo.mockReturnValue({ data: videoFull, isLoading: false });
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /download mp4/i }));
    await waitFor(() => {
      expect(toastMock.error).toHaveBeenCalledWith("Failed to download video");
    });
  });

  it("surfaces a network download error", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("offline"))));
    hooks.useSharedVideo.mockReturnValue({ data: videoFull, isLoading: false });
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /download mp4/i }));
    await waitFor(() => {
      expect(toastMock.error).toHaveBeenCalledWith("Failed to download video");
    });
  });

  it("hides metadata rows that are absent", () => {
    hooks.useSharedVideo.mockReturnValue({ data: videoMinimal, isLoading: false });
    renderPage();
    expect(screen.queryByText("Model")).not.toBeInTheDocument();
    expect(screen.queryByText("Created")).not.toBeInTheDocument();
    expect(screen.queryByText("Prompt")).not.toBeInTheDocument();
  });
});
