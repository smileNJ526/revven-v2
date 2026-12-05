/**
 * @file Tests: Brand Kit page — no-logo / form / results orchestration.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks one layer down: the SERVICE (generateBrandAsset) and the download
 * facade. The hook, React Query, and the presentational form/results run real.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import { CONTENT_POLICY_CODE } from "@/v2/features/brand-kit/api";
import type { GenerateAssetRequest } from "@/v2/features/brand-kit/api";
import { renderWithProviders } from "@tests/v2/utils";
import { BrandKitPage } from "@/v2/pages/BrandKitPage";

const mockGenerateBrandAsset = vi.hoisted(() =>
  vi.fn<(request: GenerateAssetRequest) => Promise<string>>(),
);
const mockDownloadImage = vi.hoisted(() => vi.fn(() => Promise.resolve()));

vi.mock("@/v2/features/brand-kit/api", () => ({
  generateBrandAsset: mockGenerateBrandAsset,
  CONTENT_POLICY_CODE: "content_policy",
}));

vi.mock("@/shared/image-utils", () => ({
  downloadImage: mockDownloadImage,
}));

const LOGO_ROUTE = "/?logo=https%3A%2F%2Fexample.com%2Flogo.png&companyName=Acme&tagline=Nice";

async function submitForm(): Promise<void> {
  await userEvent.type(screen.getByLabelText(/full name/i), "Jane");
  await userEvent.type(screen.getByLabelText(/email/i), "jane@example.com");
  await userEvent.click(screen.getByRole("button", { name: /generate brand kit/i }));
}

describe("BrandKitPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows the no-logo empty state when no logo is provided", () => {
    renderWithProviders(<BrandKitPage />);
    expect(screen.getByRole("heading", { name: /start with a logo/i })).toBeInTheDocument();
    expect(screen.queryByLabelText(/full name/i)).not.toBeInTheDocument();
  });

  it("shows the contact form and brand chip when a logo is present", () => {
    renderWithProviders(<BrandKitPage />, { route: LOGO_ROUTE });
    expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
    expect(screen.getByText("Acme")).toBeInTheDocument();
  });

  it("generates every asset and shows completed previews", async () => {
    mockGenerateBrandAsset.mockResolvedValue("https://example.com/out.png");
    renderWithProviders(<BrandKitPage />, { route: LOGO_ROUTE });

    await submitForm();

    await waitFor(() => {
      expect(screen.getByText(/all assets ready/i)).toBeInTheDocument();
    });
    expect(mockGenerateBrandAsset).toHaveBeenCalledTimes(6);
    expect(screen.getAllByRole("button", { name: "PNG" }).length).toBe(6);
  });

  it("opens the content-policy dialog when the service reports a refusal", async () => {
    mockGenerateBrandAsset.mockRejectedValue(
      new ApiError("A real celebrity was detected.", CONTENT_POLICY_CODE),
    );
    renderWithProviders(<BrandKitPage />, { route: LOGO_ROUTE });

    await submitForm();

    expect(await screen.findByRole("alertdialog")).toBeInTheDocument();
    expect(screen.getByText("A real celebrity was detected.")).toBeInTheDocument();
  });

  it("downloads a completed asset via the shared helper", async () => {
    mockGenerateBrandAsset.mockResolvedValue("https://example.com/out.png");
    renderWithProviders(<BrandKitPage />, { route: LOGO_ROUTE });

    await submitForm();

    await waitFor(() => {
      expect(screen.getByText(/all assets ready/i)).toBeInTheDocument();
    });
    const [firstJpg] = screen.getAllByRole("button", { name: "JPG" });
    if (firstJpg === undefined) {
      throw new Error("Expected at least one JPG download button");
    }
    await userEvent.click(firstJpg);
    expect(mockDownloadImage).toHaveBeenCalledWith(
      "https://example.com/out.png",
      "standard-business-card",
      "jpg",
    );
  });
});
