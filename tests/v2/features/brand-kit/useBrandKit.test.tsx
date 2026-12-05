/**
 * @file Tests (brand-kit): the generate mutation hook.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the service module ("@/v2/features/brand-kit/api").
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import { createTestQueryClient } from "@tests/v2/utils";
import type { GenerateAssetRequest } from "@/v2/features/brand-kit/api";
import { brandKitKeys, useGenerateBrandAsset } from "@/v2/features/brand-kit/useBrandKit";

const mockGenerateBrandAsset = vi.hoisted(() =>
  vi.fn<(request: GenerateAssetRequest) => Promise<string>>(),
);

vi.mock("@/v2/features/brand-kit/api", () => ({
  generateBrandAsset: mockGenerateBrandAsset,
}));

const request: GenerateAssetRequest = {
  logoUrl: "https://example.com/logo.png",
  prompt: "Create a business card",
  width: 1050,
  height: 600,
};

function createWrapper(queryClient: ReturnType<typeof createTestQueryClient>) {
  return function Wrapper({ children }: { children: ReactNode }): ReactElement {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

describe("useGenerateBrandAsset", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("exposes a stable namespaced mutation key", () => {
    expect(brandKitKeys.generate).toEqual(["v2", "brandKit", "generate"]);
  });

  it("returns the generated image URL on success", async () => {
    mockGenerateBrandAsset.mockResolvedValue("https://example.com/card.png");
    const { result } = renderHook(() => useGenerateBrandAsset(), {
      wrapper: createWrapper(createTestQueryClient()),
    });

    result.current.mutate(request);

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toBe("https://example.com/card.png");
    expect(mockGenerateBrandAsset).toHaveBeenCalledWith(request);
  });

  it("surfaces service failures as ApiError", async () => {
    mockGenerateBrandAsset.mockRejectedValue(new ApiError("nope", "edit_image_error"));
    const { result } = renderHook(() => useGenerateBrandAsset(), {
      wrapper: createWrapper(createTestQueryClient()),
    });

    result.current.mutate(request);

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
    expect(result.current.error).toBeInstanceOf(ApiError);
  });
});
