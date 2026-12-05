/**
 * @file Tests (vector-generator): the generate mutation hook.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the service module ("@/v2/features/vector-generator/api").
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import { createTestQueryClient } from "@tests/v2/utils";
import type { VectorInput, VectorResult } from "@/v2/features/vector-generator/api";
import {
  useGenerateVector,
  vectorGeneratorKeys,
} from "@/v2/features/vector-generator/useVectorGenerator";

const mockGenerateVector = vi.hoisted(() => vi.fn<(input: VectorInput) => Promise<VectorResult>>());

vi.mock("@/v2/features/vector-generator/api", () => ({
  generateVector: mockGenerateVector,
}));

const input: VectorInput = {
  prompt: "a cute panda",
  imageSize: "square_hd",
  colors: [],
  backgroundColor: null,
  safety: true,
};

const result: VectorResult = { url: "https://cdn/vector.svg", fileName: "panda.svg" };

function createWrapper(queryClient: ReturnType<typeof createTestQueryClient>) {
  return function Wrapper({ children }: { children: ReactNode }): ReactElement {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

describe("useGenerateVector", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("exposes a stable namespaced mutation key", () => {
    expect(vectorGeneratorKeys.generate).toEqual(["v2", "vectorGenerator", "generate"]);
  });

  it("returns the generated vector on success", async () => {
    mockGenerateVector.mockResolvedValue(result);
    const { result: hook } = renderHook(() => useGenerateVector(), {
      wrapper: createWrapper(createTestQueryClient()),
    });

    hook.current.mutate(input);

    await waitFor(() => {
      expect(hook.current.isSuccess).toBe(true);
    });
    expect(hook.current.data).toEqual(result);
    expect(mockGenerateVector).toHaveBeenCalledWith(input);
  });

  it("surfaces service failures as ApiError", async () => {
    mockGenerateVector.mockRejectedValue(new ApiError("nope", "generate_vector_error"));
    const { result: hook } = renderHook(() => useGenerateVector(), {
      wrapper: createWrapper(createTestQueryClient()),
    });

    hook.current.mutate(input);

    await waitFor(() => {
      expect(hook.current.isError).toBe(true);
    });
    expect(hook.current.error).toBeInstanceOf(ApiError);
  });
});
