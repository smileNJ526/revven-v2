/**
 * @file Tests: Vector Generator page — idle/loading/success/error orchestration
 *   plus the download side effect.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks one layer down: the SERVICE (generateVector). The hook, React Query, and
 * the presentational form/preview all run for real.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import type { VectorInput, VectorResult } from "@/v2/features/vector-generator/api";
import { renderWithProviders } from "@tests/v2/utils";
import { VectorGeneratorPage } from "@/v2/pages/VectorGeneratorPage";

const mockGenerateVector = vi.hoisted(() => vi.fn<(input: VectorInput) => Promise<VectorResult>>());

vi.mock("@/v2/features/vector-generator/api", () => ({
  generateVector: mockGenerateVector,
}));

const result: VectorResult = { url: "https://cdn/vector.svg", fileName: "panda.svg" };

async function fillAndGenerate(): Promise<void> {
  await userEvent.type(screen.getByLabelText(/prompt/i), "a cute panda");
  await userEvent.click(screen.getByRole("button", { name: /generate vector/i }));
}

describe("VectorGeneratorPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows the idle placeholder before any generation", () => {
    renderWithProviders(<VectorGeneratorPage />);
    expect(screen.getByText(/your vector will appear here/i)).toBeInTheDocument();
  });

  it("renders the generated vector after a successful run", async () => {
    mockGenerateVector.mockResolvedValue(result);
    renderWithProviders(<VectorGeneratorPage />);

    await fillAndGenerate();

    expect(await screen.findByRole("img", { name: /generated vector/i })).toHaveAttribute(
      "src",
      "https://cdn/vector.svg",
    );
    expect(mockGenerateVector).toHaveBeenCalledWith(
      expect.objectContaining({ prompt: "a cute panda" }),
    );
  });

  it("surfaces a clear error message and retries on demand", async () => {
    mockGenerateVector.mockRejectedValue(
      new ApiError("Rate limit exceeded. Please try again shortly.", "generate_vector_error"),
    );
    renderWithProviders(<VectorGeneratorPage />);

    await fillAndGenerate();

    expect(await screen.findByText(/rate limit exceeded/i)).toBeInTheDocument();
    expect(mockGenerateVector).toHaveBeenCalledTimes(1);

    mockGenerateVector.mockResolvedValue(result);
    await userEvent.click(screen.getByRole("button", { name: /retry/i }));

    await waitFor(() => {
      expect(mockGenerateVector).toHaveBeenCalledTimes(2);
    });
    expect(await screen.findByRole("img", { name: /generated vector/i })).toBeInTheDocument();
  });

  it("shows a loading state while generating", async () => {
    let resolve: (value: VectorResult) => void = () => undefined;
    mockGenerateVector.mockReturnValue(
      new Promise<VectorResult>((res) => {
        resolve = res;
      }),
    );
    renderWithProviders(<VectorGeneratorPage />);

    await fillAndGenerate();

    expect(await screen.findByTestId("vector-loading")).toBeInTheDocument();

    resolve(result);
    expect(await screen.findByRole("img", { name: /generated vector/i })).toBeInTheDocument();
  });

  describe("download", () => {
    const createObjectUrl = vi.spyOn(URL, "createObjectURL");
    const revokeObjectUrl = vi.spyOn(URL, "revokeObjectURL");

    beforeEach(() => {
      createObjectUrl.mockReturnValue("blob:vector");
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

    it("downloads the generated vector via a blob anchor", async () => {
      mockGenerateVector.mockResolvedValue(result);
      renderWithProviders(<VectorGeneratorPage />);

      await fillAndGenerate();
      await screen.findByRole("img", { name: /generated vector/i });

      await userEvent.click(screen.getByRole("button", { name: /download svg/i }));

      await waitFor(() => {
        expect(createObjectUrl).toHaveBeenCalled();
      });
      expect(revokeObjectUrl).toHaveBeenCalledWith("blob:vector");
    });

    it("falls back to opening the url when the fetch fails", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(() => Promise.reject(new Error("network"))),
      );
      const openSpy = vi.spyOn(window, "open").mockReturnValue(null);
      mockGenerateVector.mockResolvedValue(result);
      renderWithProviders(<VectorGeneratorPage />);

      await fillAndGenerate();
      await screen.findByRole("img", { name: /generated vector/i });

      await userEvent.click(screen.getByRole("button", { name: /download svg/i }));

      await waitFor(() => {
        expect(openSpy).toHaveBeenCalledWith("https://cdn/vector.svg", "_blank");
      });
    });
  });
});
