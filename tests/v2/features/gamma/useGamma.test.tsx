/**
 * @file Tests (gamma): the React Query bindings — generate mutation + quota query.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks one layer down: the sibling SERVICE (@/v2/features/gamma/api). React
 * Query runs for real inside the shared test QueryClient.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { PropsWithChildren, ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { GammaInput, GammaQuota, GammaResult } from "@/v2/features/gamma/api";
import { gammaKeys, useGammaQuota, useGenerateGamma } from "@/v2/features/gamma/useGamma";
import { createTestQueryClient } from "@tests/v2/utils";

const mockGenerateGamma = vi.hoisted(() =>
  vi.fn<(input: GammaInput) => Promise<GammaResult>>(),
);
const mockFetchGammaQuota = vi.hoisted(() => vi.fn<(userId: string) => Promise<GammaQuota>>());

vi.mock("@/v2/features/gamma/api", () => ({
  generateGamma: mockGenerateGamma,
  fetchGammaQuota: mockFetchGammaQuota,
}));

const input: GammaInput = { inputText: "content", textMode: "generate", numCards: 10 };
const result: GammaResult = { pptxUrl: "https://cdn/deck.pptx" };
const quota: GammaQuota = { used: 1, limit: 10, remaining: 9, exceeded: false, planType: "pro" };

function makeWrapper(): ({ children }: PropsWithChildren) => ReactElement {
  const client = createTestQueryClient();
  return function Wrapper({ children }: PropsWithChildren): ReactElement {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

describe("useGamma hooks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("keys are namespaced under v2/gamma", () => {
    expect(gammaKeys.generate).toEqual(["v2", "gamma", "generate"]);
    expect(gammaKeys.quota("u1")).toEqual(["v2", "gamma", "quota", "u1"]);
  });

  it("useGenerateGamma runs the mutation and exposes the result", async () => {
    mockGenerateGamma.mockResolvedValue(result);
    const { result: hook } = renderHook(() => useGenerateGamma(), { wrapper: makeWrapper() });

    hook.current.mutate(input);

    await waitFor(() => {
      expect(hook.current.isSuccess).toBe(true);
    });
    expect(hook.current.data).toEqual(result);
    expect(mockGenerateGamma).toHaveBeenCalledWith(input);
  });

  it("useGammaQuota fetches when a user id is present", async () => {
    mockFetchGammaQuota.mockResolvedValue(quota);
    const { result: hook } = renderHook(() => useGammaQuota("user-1"), { wrapper: makeWrapper() });

    await waitFor(() => {
      expect(hook.current.isSuccess).toBe(true);
    });
    expect(hook.current.data).toEqual(quota);
    expect(mockFetchGammaQuota).toHaveBeenCalledWith("user-1");
  });

  it("useGammaQuota is skipped when signed out (null user)", () => {
    const { result: hook } = renderHook(() => useGammaQuota(null), { wrapper: makeWrapper() });
    expect(hook.current.fetchStatus).toBe("idle");
    expect(mockFetchGammaQuota).not.toHaveBeenCalled();
  });
});
