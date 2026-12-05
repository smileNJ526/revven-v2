/**
 * @file Tests: Logo Generator page — idle/loading/success/error orchestration
 *   plus the download side effect.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks one layer down: the SERVICE (generateLogo). The hook, React Query, and
 * the presentational form/preview all run for real. react-router's
 * useNavigate is stubbed so navigation side effects are observable.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { V2_BASE } from "@/v2/api/basePath";
import { ApiError } from "@/v2/api/errors";
import type { LogoInput, LogoResult } from "@/v2/features/logo-generator/api";
import { renderWithProviders } from "@tests/v2/utils";
import { LogoGeneratorPage } from "@/v2/pages/LogoGeneratorPage";

const mockGenerateLogo = vi.hoisted(() => vi.fn<(input: LogoInput) => Promise<LogoResult>>());
const mockNavigate = vi.hoisted(() => vi.fn());

vi.mock("@/v2/features/logo-generator/api", () => ({
  generateLogo: mockGenerateLogo,
}));

vi.mock("react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router")>();
  return { ...actual, useNavigate: () => mockNavigate };
});

const result: LogoResult = {
  logos: [{ png: "https://cdn/logo1.png", svg: "https://cdn/logo1.svg" }],
  message: "Logos generated and saved to My Library!",
};

async function fillAndGenerate(): Promise<void> {
  await userEvent.type(screen.getByLabelText(/company name/i), "Northwind Coffee");
  await userEvent.selectOptions(screen.getByLabelText(/industry/i), "Technology");
  await userEvent.selectOptions(screen.getByLabelText(/visual style/i), "modern");
  await userEvent.click(screen.getByRole("button", { name: /generate logo/i }));
}

describe("LogoGeneratorPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows the idle placeholder before any generation", () => {
    renderWithProviders(<LogoGeneratorPage />);
    expect(screen.getByText(/your logos will appear here/i)).toBeInTheDocument();
  });

  it("renders the generated logo after a successful run", async () => {
    mockGenerateLogo.mockResolvedValue(result);
    renderWithProviders(<LogoGeneratorPage />);

    await fillAndGenerate();

    expect(await screen.findByRole("img", { name: /generated logo 1/i })).toHaveAttribute(
      "src",
      "https://cdn/logo1.png",
    );
    expect(mockGenerateLogo).toHaveBeenCalledWith(
      expect.objectContaining({ companyName: "Northwind Coffee" }),
    );
  });

  it("surfaces a clear error message and retries on demand", async () => {
    mockGenerateLogo.mockRejectedValue(
      new ApiError("Rate limit exceeded. Please try again shortly.", "generate_logo_error"),
    );
    renderWithProviders(<LogoGeneratorPage />);

    await fillAndGenerate();

    expect(await screen.findByText(/rate limit exceeded/i)).toBeInTheDocument();
    expect(mockGenerateLogo).toHaveBeenCalledTimes(1);

    mockGenerateLogo.mockResolvedValue(result);
    await userEvent.click(screen.getByRole("button", { name: /retry/i }));

    await waitFor(() => {
      expect(mockGenerateLogo).toHaveBeenCalledTimes(2);
    });
    expect(await screen.findByRole("img", { name: /generated logo 1/i })).toBeInTheDocument();
  });

  it("navigates to the brand kit with the logo and company details", async () => {
    mockGenerateLogo.mockResolvedValue(result);
    renderWithProviders(<LogoGeneratorPage />);

    await fillAndGenerate();
    await screen.findByRole("img", { name: /generated logo 1/i });

    await userEvent.click(screen.getByRole("button", { name: /create complete brand kit/i }));

    expect(mockNavigate).toHaveBeenCalledTimes(1);
    const target = mockNavigate.mock.calls[0]?.[0] as string;
    expect(target).toContain(`${V2_BASE}/tools/brand-kit`);
    expect(target).toContain("companyName=Northwind+Coffee");
  });

  describe("download", () => {
    const createObjectUrl = vi.spyOn(URL, "createObjectURL");
    const revokeObjectUrl = vi.spyOn(URL, "revokeObjectURL");

    beforeEach(() => {
      createObjectUrl.mockReturnValue("blob:logo");
      revokeObjectUrl.mockImplementation(() => undefined);
      vi.stubGlobal(
        "fetch",
        vi.fn(() => Promise.resolve({ blob: () => Promise.resolve(new Blob(["<svg />"])) })),
      );
    });

    afterEach(() => {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    it("downloads the generated logo via a blob anchor", async () => {
      mockGenerateLogo.mockResolvedValue(result);
      renderWithProviders(<LogoGeneratorPage />);

      await fillAndGenerate();
      await screen.findByRole("img", { name: /generated logo 1/i });

      await userEvent.click(screen.getByRole("button", { name: /download png/i }));

      await waitFor(() => {
        expect(createObjectUrl).toHaveBeenCalled();
      });
      expect(revokeObjectUrl).toHaveBeenCalledWith("blob:logo");
    });

    it("falls back to opening the url when the fetch fails", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(() => Promise.reject(new Error("network"))),
      );
      const openSpy = vi.spyOn(window, "open").mockReturnValue(null);
      mockGenerateLogo.mockResolvedValue(result);
      renderWithProviders(<LogoGeneratorPage />);

      await fillAndGenerate();
      await screen.findByRole("img", { name: /generated logo 1/i });

      await userEvent.click(screen.getByRole("button", { name: /download png/i }));

      await waitFor(() => {
        expect(openSpy).toHaveBeenCalledWith("https://cdn/logo1.png", "_blank");
      });
    });
  });
});
