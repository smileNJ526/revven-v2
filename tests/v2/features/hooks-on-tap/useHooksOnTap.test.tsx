/**
 * @file Tests (hooks-on-tap): the generate mutation hook.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the service module ("@/v2/features/hooks-on-tap/api").
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import { createTestQueryClient } from "@tests/v2/utils";
import type { Hook, HookInput } from "@/v2/features/hooks-on-tap/api";
import { hooksOnTapKeys, useGenerateHooks } from "@/v2/features/hooks-on-tap/useHooksOnTap";

const mockGenerateHooks = vi.hoisted(() => vi.fn<(input: HookInput) => Promise<Hook[]>>());

vi.mock("@/v2/features/hooks-on-tap/api", () => ({
  generateHooks: mockGenerateHooks,
}));

const input: HookInput = {
  product: "AI email assistant",
  audience: "busy founders",
  benefits: "",
  painPoints: "",
  uniqueMechanism: "",
  urgency: "medium",
};

const hooks: Hook[] = [
  { text: "Stop drowning in email", type: "Pain", score: 9, ctrPotential: 12, explanation: "e" },
];

function createWrapper(queryClient: ReturnType<typeof createTestQueryClient>) {
  return function Wrapper({ children }: { children: ReactNode }): ReactElement {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

describe("useGenerateHooks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("exposes a stable namespaced mutation key", () => {
    expect(hooksOnTapKeys.generate).toEqual(["v2", "hooksOnTap", "generate"]);
  });

  it("returns generated hooks on success", async () => {
    mockGenerateHooks.mockResolvedValue(hooks);
    const { result } = renderHook(() => useGenerateHooks(), {
      wrapper: createWrapper(createTestQueryClient()),
    });

    result.current.mutate(input);

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toEqual(hooks);
    expect(mockGenerateHooks).toHaveBeenCalledWith(input);
  });

  it("surfaces service failures as ApiError", async () => {
    mockGenerateHooks.mockRejectedValue(new ApiError("nope", "tool_chat_error"));
    const { result } = renderHook(() => useGenerateHooks(), {
      wrapper: createWrapper(createTestQueryClient()),
    });

    result.current.mutate(input);

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
    expect(result.current.error).toBeInstanceOf(ApiError);
  });
});
