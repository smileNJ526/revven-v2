/**
 * @file Tests (public page): `/shared-photo/:slug` — metadata + PNG/JPG download.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, @tests/*, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks the feature hooks, the shared `downloadImage` util, and `sonner`.
 */
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@tests/v2/utils";
import SharedPhoto from "@/v2/public/SharedPhoto";
import type { SharedPhoto as SharedPhotoRow } from "@/v2/features/share/api";

const hooks = vi.hoisted(() => ({ useSharedPhoto: vi.fn(), useAffiliateReferrer: vi.fn() }));
vi.mock("@/v2/features/share/useShare", () => hooks);

const imageUtils = vi.hoisted(() => ({ downloadImage: vi.fn() }));
vi.mock("@/shared/image-utils", () => imageUtils);

const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast: toastMock }));

const photoFull: SharedPhotoRow = {
  id: "i1",
  title: "My Pic",
  description: "A description",
  image_url: "http://img/p.png",
  model_used: "dall-e-3",
  created_at: "2026-01-02T00:00:00Z",
  prompt_used: "a prompt",
  user_id: "owner-1",
};

const photoMinimal: SharedPhotoRow = {
  ...photoFull,
  description: null,
  model_used: null,
  created_at: null,
  prompt_used: null,
};

function renderPage(): void {
  renderWithProviders(
    <HelmetProvider>
      <Routes>
        <Route path="/shared-photo/:slug" element={<SharedPhoto />} />
      </Routes>
    </HelmetProvider>,
    { route: "/shared-photo/demo" },
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  hooks.useAffiliateReferrer.mockReturnValue(null);
  imageUtils.downloadImage.mockResolvedValue(undefined);
});

describe("SharedPhoto page", () => {
  it("shows the loading frame", () => {
    hooks.useSharedPhoto.mockReturnValue({ data: undefined, isLoading: true });
    renderPage();
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("shows the not-found frame", () => {
    hooks.useSharedPhoto.mockReturnValue({ data: null, isLoading: false });
    renderPage();
    expect(screen.getByRole("heading", { name: "Image not found" })).toBeInTheDocument();
  });

  it("renders the image, metadata, and description", () => {
    hooks.useSharedPhoto.mockReturnValue({ data: photoFull, isLoading: false });
    renderPage();
    expect(screen.getByRole("heading", { name: "My Pic" })).toBeInTheDocument();
    expect(screen.getByAltText("My Pic")).toBeInTheDocument();
    expect(screen.getByText("A description")).toBeInTheDocument();
    expect(screen.getByText("dall-e-3")).toBeInTheDocument();
    expect(screen.getByText("a prompt")).toBeInTheDocument();
    expect(screen.getByText("Created")).toBeInTheDocument();
  });

  it("downloads as PNG and JPG with a sanitized filename", async () => {
    hooks.useSharedPhoto.mockReturnValue({ data: photoFull, isLoading: false });
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "PNG" }));
    await waitFor(() => {
      expect(imageUtils.downloadImage).toHaveBeenCalledWith("http://img/p.png", "My_Pic", "png");
    });
    fireEvent.click(screen.getByRole("button", { name: "JPG" }));
    await waitFor(() => {
      expect(imageUtils.downloadImage).toHaveBeenCalledWith("http://img/p.png", "My_Pic", "jpg");
    });
  });

  it("hides metadata rows that are absent", () => {
    hooks.useSharedPhoto.mockReturnValue({ data: photoMinimal, isLoading: false });
    renderPage();
    expect(screen.queryByText("Model")).not.toBeInTheDocument();
    expect(screen.queryByText("Created")).not.toBeInTheDocument();
    expect(screen.queryByText("Prompt")).not.toBeInTheDocument();
  });
});
