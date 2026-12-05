/**
 * @file Tests: Gamma page — idle/loading/success/error orchestration plus the
 *   download side effect.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks one layer down: the auth facade + the SERVICE (generateGamma /
 * fetchGammaQuota). The hooks, React Query, and the presentational
 * form/result all run for real.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import type { GammaInput, GammaQuota, GammaResult } from "@/v2/features/gamma/api";
import { makeAuthState, renderWithProviders } from "@tests/v2/utils";
import { GammaPage } from "@/v2/pages/GammaPage";

const mockGenerateGamma = vi.hoisted(() =>
  vi.fn<(input: GammaInput) => Promise<GammaResult>>(),
);
const mockFetchGammaQuota = vi.hoisted(() =>
  vi.fn<(userId: string) => Promise<GammaQuota>>(),
);
const mockUseAuth = vi.hoisted(() => vi.fn());

vi.mock("@/shared/auth", () => ({
  useAuth: mockUseAuth,
}));

vi.mock("@/v2/features/gamma/api", () => ({
  generateGamma: mockGenerateGamma,
  fetchGammaQuota: mockFetchGammaQuota,
}));

const result: GammaResult = { pptxUrl: "https://cdn/deck.pptx" };
const quota: GammaQuota = { used: 1, limit: 10, remaining: 9, exceeded: false, planType: "pro" };

async function fillAndGenerate(): Promise<void> {
  await userEvent.type(screen.getByLabelText(/your content/i), "a deck about pandas");
  await userEvent.click(screen.getByRole("button", { name: /generate presentation/i }));
}

describe("GammaPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue(makeAuthState());
    mockFetchGammaQuota.mockResolvedValue(quota);
  });

  it("shows the idle placeholder before any generation", () => {
    renderWithProviders(<GammaPage />);
    expect(screen.getByText(/your presentation will appear here/i)).toBeInTheDocument();
  });

  it("renders the generated presentation after a successful run", async () => {
    mockGenerateGamma.mockResolvedValue(result);
    renderWithProviders(<GammaPage />);

    await fillAndGenerate();

    expect(await screen.findByText(/your powerpoint is ready/i)).toBeInTheDocument();
    expect(mockGenerateGamma).toHaveBeenCalledWith(
      expect.objectContaining({ inputText: "a deck about pandas" }),
    );
  });

  it("surfaces a clear error message and retries on demand", async () => {
    mockGenerateGamma.mockRejectedValue(new ApiError("Rate limit exceeded.", "gamma_generate_error"));
    renderWithProviders(<GammaPage />);

    await fillAndGenerate();

    expect(await screen.findByText(/rate limit exceeded/i)).toBeInTheDocument();
    expect(mockGenerateGamma).toHaveBeenCalledTimes(1);

    mockGenerateGamma.mockResolvedValue(result);
    await userEvent.click(screen.getByRole("button", { name: /retry/i }));

    await waitFor(() => {
      expect(mockGenerateGamma).toHaveBeenCalledTimes(2);
    });
    expect(await screen.findByText(/your powerpoint is ready/i)).toBeInTheDocument();
  });

  it("shows a loading state while generating", async () => {
    let resolve: (value: GammaResult) => void = () => undefined;
    mockGenerateGamma.mockReturnValue(
      new Promise<GammaResult>((res) => {
        resolve = res;
      }),
    );
    renderWithProviders(<GammaPage />);

    await fillAndGenerate();

    expect(await screen.findByTestId("gamma-loading")).toBeInTheDocument();

    resolve(result);
    expect(await screen.findByText(/your powerpoint is ready/i)).toBeInTheDocument();
  });

  describe("download", () => {
    const createObjectUrl = vi.spyOn(URL, "createObjectURL");
    const revokeObjectUrl = vi.spyOn(URL, "revokeObjectURL");

    beforeEach(() => {
      createObjectUrl.mockReturnValue("blob:deck");
      revokeObjectUrl.mockImplementation(() => undefined);
      vi.stubGlobal(
        "fetch",
        vi.fn(() => Promise.resolve({ blob: () => Promise.resolve(new Blob(["pptx"])) })),
      );
    });

    afterEach(() => {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    it("downloads the generated deck via a blob anchor", async () => {
      mockGenerateGamma.mockResolvedValue(result);
      renderWithProviders(<GammaPage />);

      await fillAndGenerate();
      await screen.findByText(/your powerpoint is ready/i);

      await userEvent.click(screen.getByRole("button", { name: /download powerpoint/i }));

      await waitFor(() => {
        expect(createObjectUrl).toHaveBeenCalled();
      });
      expect(revokeObjectUrl).toHaveBeenCalledWith("blob:deck");
    });

    it("falls back to opening the url when the fetch fails", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(() => Promise.reject(new Error("network"))),
      );
      const openSpy = vi.spyOn(window, "open").mockReturnValue(null);
      mockGenerateGamma.mockResolvedValue(result);
      renderWithProviders(<GammaPage />);

      await fillAndGenerate();
      await screen.findByText(/your powerpoint is ready/i);

      await userEvent.click(screen.getByRole("button", { name: /download powerpoint/i }));

      await waitFor(() => {
        expect(openSpy).toHaveBeenCalledWith("https://cdn/deck.pptx", "_blank");
      });
    });
  });
});
