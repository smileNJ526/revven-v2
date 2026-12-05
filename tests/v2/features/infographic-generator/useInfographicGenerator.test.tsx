/**
 * @file Tests (infographic-generator): the generate/regenerate mutation hooks.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the service module
 * ("@/v2/features/infographic-generator/api").
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import { createTestQueryClient } from "@tests/v2/utils";
import type {
  InfographicInput,
  InfographicResult,
  RegenerateInput,
} from "@/v2/features/infographic-generator/api";
import {
  infographicGeneratorKeys,
  useGenerateInfographic,
  useRegenerateInfographic,
} from "@/v2/features/infographic-generator/useInfographicGenerator";

const mockGenerate = vi.hoisted(() =>
  vi.fn<(input: InfographicInput) => Promise<InfographicResult>>(),
);
const mockRender = vi.hoisted(() => vi.fn<(input: RegenerateInput) => Promise<string>>());

vi.mock("@/v2/features/infographic-generator/api", () => ({
  generateInfographic: mockGenerate,
  renderInfographic: mockRender,
}));

const input: InfographicInput = { content: "raw", styleId: "whiteboard", sizeId: "square" };
const result: InfographicResult = {
  imageUrl: "https://cdn/ig.png",
  processedContent: { headline: "H", contentType: "How-to", points: ["p"] },
};

function createWrapper(queryClient: ReturnType<typeof createTestQueryClient>) {
  return function Wrapper({ children }: { children: ReactNode }): ReactElement {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

describe("useGenerateInfographic", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("exposes stable namespaced mutation keys", () => {
    expect(infographicGeneratorKeys.generate).toEqual(["v2", "infographicGenerator", "generate"]);
    expect(infographicGeneratorKeys.regenerate).toEqual([
      "v2",
      "infographicGenerator",
      "regenerate",
    ]);
  });

  it("returns the generated result on success", async () => {
    mockGenerate.mockResolvedValue(result);
    const { result: hook } = renderHook(() => useGenerateInfographic(), {
      wrapper: createWrapper(createTestQueryClient()),
    });

    hook.current.mutate(input);

    await waitFor(() => {
      expect(hook.current.isSuccess).toBe(true);
    });
    expect(hook.current.data).toEqual(result);
    expect(mockGenerate).toHaveBeenCalledWith(input);
  });

  it("surfaces service failures as ApiError", async () => {
    mockGenerate.mockRejectedValue(new ApiError("nope", "empty_result"));
    const { result: hook } = renderHook(() => useGenerateInfographic(), {
      wrapper: createWrapper(createTestQueryClient()),
    });

    hook.current.mutate(input);

    await waitFor(() => {
      expect(hook.current.isError).toBe(true);
    });
    expect(hook.current.error).toBeInstanceOf(ApiError);
  });
});

describe("useRegenerateInfographic", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns the re-rendered image url", async () => {
    mockRender.mockResolvedValue("https://cdn/new.png");
    const { result: hook } = renderHook(() => useRegenerateInfographic(), {
      wrapper: createWrapper(createTestQueryClient()),
    });

    hook.current.mutate({
      processedContent: result.processedContent,
      styleId: "whiteboard",
      sizeId: "square",
    });

    await waitFor(() => {
      expect(hook.current.isSuccess).toBe(true);
    });
    expect(hook.current.data).toBe("https://cdn/new.png");
  });
});
