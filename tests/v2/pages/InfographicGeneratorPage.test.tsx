/**
 * @file Tests: Infographic Generator page — idle/loading/success/error
 *   orchestration plus the download side effect.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks one layer down: the SERVICE (generateInfographic/renderInfographic) and
 * the notify sibling. The hooks, React Query, and the presentational
 * form/preview all run for real.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import { CONTENT_POLICY_CODE } from "@/v2/features/infographic-generator/api";
import type {
  InfographicInput,
  InfographicResult,
  RegenerateInput,
} from "@/v2/features/infographic-generator/api";
import { renderWithProviders } from "@tests/v2/utils";
import { InfographicGeneratorPage } from "@/v2/pages/InfographicGeneratorPage";

const mockGenerate = vi.hoisted(() =>
  vi.fn<(input: InfographicInput) => Promise<InfographicResult>>(),
);
const mockRender = vi.hoisted(() => vi.fn<(input: RegenerateInput) => Promise<string>>());

vi.mock("@/v2/features/infographic-generator/api", async (importOriginal) => {
  const actual = await importOriginal<
    typeof import("@/v2/features/infographic-generator/api")
  >();
  return {
    ...actual,
    generateInfographic: mockGenerate,
    renderInfographic: mockRender,
  };
});

vi.mock("@/v2/components/notifications/notify", () => ({
  notify: { success: vi.fn(), danger: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

const result: InfographicResult = {
  imageUrl: "https://cdn/ig.png",
  processedContent: { headline: "Ten Tips", contentType: "How-to", points: ["p"] },
};

async function fillAndGenerate(): Promise<void> {
  await userEvent.type(screen.getByLabelText(/content/i), "some article text");
  await userEvent.click(screen.getByRole("button", { name: /Hand-drawn marker sketches/i }));
  await userEvent.click(screen.getByRole("button", { name: /generate infographic/i }));
}

describe("InfographicGeneratorPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows the idle placeholder before any generation", () => {
    renderWithProviders(<InfographicGeneratorPage />);
    expect(screen.getByText(/add your content, pick a visual style/i)).toBeInTheDocument();
  });

  it("renders the generated infographic after a successful run", async () => {
    mockGenerate.mockResolvedValue(result);
    renderWithProviders(<InfographicGeneratorPage />);

    await fillAndGenerate();

    expect(await screen.findByRole("img", { name: /generated infographic/i })).toHaveAttribute(
      "src",
      "https://cdn/ig.png",
    );
    expect(mockGenerate).toHaveBeenCalledWith(
      expect.objectContaining({ content: "some article text", styleId: "whiteboard" }),
    );
  });

  it("surfaces a clear error message and retries on demand", async () => {
    mockGenerate.mockRejectedValue(new ApiError("Rate limit exceeded.", "generate_infographic_error"));
    renderWithProviders(<InfographicGeneratorPage />);

    await fillAndGenerate();

    expect(await screen.findByText(/rate limit exceeded/i)).toBeInTheDocument();
    expect(mockGenerate).toHaveBeenCalledTimes(1);

    mockGenerate.mockResolvedValue(result);
    await userEvent.click(screen.getByRole("button", { name: /retry/i }));

    await waitFor(() => {
      expect(mockGenerate).toHaveBeenCalledTimes(2);
    });
    expect(await screen.findByRole("img", { name: /generated infographic/i })).toBeInTheDocument();
  });

  it("labels a content-policy decline distinctly", async () => {
    mockGenerate.mockRejectedValue(
      new ApiError("Depicts a real public figure.", CONTENT_POLICY_CODE),
    );
    renderWithProviders(<InfographicGeneratorPage />);

    await fillAndGenerate();

    expect(await screen.findByText(/content policy violation/i)).toBeInTheDocument();
    expect(screen.getByText(/depicts a real public figure/i)).toBeInTheDocument();
  });

  it("shows a loading state while generating", async () => {
    let resolve: (value: InfographicResult) => void = () => undefined;
    mockGenerate.mockReturnValue(
      new Promise<InfographicResult>((res) => {
        resolve = res;
      }),
    );
    renderWithProviders(<InfographicGeneratorPage />);

    await fillAndGenerate();

    expect(await screen.findByTestId("infographic-loading")).toBeInTheDocument();

    resolve(result);
    expect(await screen.findByRole("img", { name: /generated infographic/i })).toBeInTheDocument();
  });

  describe("download", () => {
    beforeEach(() => {
      class MockImage {
        crossOrigin = "";
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        width = 100;
        height = 100;
        set src(_value: string) {
          setTimeout(() => this.onload?.(), 0);
        }
      }
      vi.stubGlobal("Image", MockImage);
      const toDataURL = vi.fn(() => "data:image/png;base64,abc");
      const getContext = vi.fn(() => ({
        fillStyle: "",
        fillRect: vi.fn(),
        drawImage: vi.fn(),
      }));
      vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockImplementation(toDataURL);
      vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
        getContext as unknown as HTMLCanvasElement["getContext"],
      );
    });

    afterEach(() => {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    it("downloads the generated infographic via an anchor", async () => {
      mockGenerate.mockResolvedValue(result);
      const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
        () => undefined,
      );
      renderWithProviders(<InfographicGeneratorPage />);

      await fillAndGenerate();
      await screen.findByRole("img", { name: /generated infographic/i });

      await userEvent.click(screen.getByRole("button", { name: /download png/i }));

      await waitFor(() => {
        expect(clickSpy).toHaveBeenCalled();
      });
    });
  });
});
