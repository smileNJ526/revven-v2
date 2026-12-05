/**
 * @file Tests (logo-generator): the generate mutation hook.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the service module ("@/v2/features/logo-generator/api").
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import { createTestQueryClient } from "@tests/v2/utils";
import type { LogoInput, LogoResult } from "@/v2/features/logo-generator/api";
import {
  logoGeneratorKeys,
  useGenerateLogo,
} from "@/v2/features/logo-generator/useLogoGenerator";

const mockGenerateLogo = vi.hoisted(() => vi.fn<(input: LogoInput) => Promise<LogoResult>>());

vi.mock("@/v2/features/logo-generator/api", () => ({
  generateLogo: mockGenerateLogo,
}));

const input: LogoInput = {
  companyName: "Northwind Coffee",
  industry: "Food & Beverage",
  tagline: "",
  style: "modern",
  primaryColor: null,
  secondaryColor: null,
  aiPickColors: true,
  iconStyle: "combination",
  additionalDetails: "",
  aspectRatio: "1:1",
  variationCount: 1,
  useAIEnhancement: true,
};

const result: LogoResult = {
  logos: [{ png: "https://cdn/logo1.png", svg: null }],
  message: "Done!",
};

function createWrapper(queryClient: ReturnType<typeof createTestQueryClient>) {
  return function Wrapper({ children }: { children: ReactNode }): ReactElement {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

describe("useGenerateLogo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("exposes a stable namespaced mutation key", () => {
    expect(logoGeneratorKeys.generate).toEqual(["v2", "logoGenerator", "generate"]);
  });

  it("returns the generated logos on success", async () => {
    mockGenerateLogo.mockResolvedValue(result);
    const { result: hook } = renderHook(() => useGenerateLogo(), {
      wrapper: createWrapper(createTestQueryClient()),
    });

    hook.current.mutate(input);

    await waitFor(() => {
      expect(hook.current.isSuccess).toBe(true);
    });
    expect(hook.current.data).toEqual(result);
    expect(mockGenerateLogo).toHaveBeenCalledWith(input);
  });

  it("surfaces service failures as ApiError", async () => {
    mockGenerateLogo.mockRejectedValue(new ApiError("nope", "generate_logo_error"));
    const { result: hook } = renderHook(() => useGenerateLogo(), {
      wrapper: createWrapper(createTestQueryClient()),
    });

    hook.current.mutate(input);

    await waitFor(() => {
      expect(hook.current.isError).toBe(true);
    });
    expect(hook.current.error).toBeInstanceOf(ApiError);
  });
});
