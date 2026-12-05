/**
 * @file Tests (overview): work-overview query hook.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the service module ("@/v2/features/overview/api").
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import { createTestQueryClient } from "@tests/v2/utils";
import type { WorkOverview } from "@/v2/features/overview/api";
import { overviewKeys, useWorkOverview } from "@/v2/features/overview/useOverview";

const mockFetchWorkOverview = vi.hoisted(() =>
  vi.fn<(userId: string) => Promise<WorkOverview>>(),
);

vi.mock("@/v2/features/overview/api", () => ({
  fetchWorkOverview: mockFetchWorkOverview,
}));

const overview: WorkOverview = {
  savedPrompts: 3,
  imagesCreated: 7,
  videosCreated: 2,
  contentCalendars: 4,
  recentPrompts: [],
  promptsPerWeek: [{ weekStart: "2026-07-11", count: 1 }],
};

function createWrapper(queryClient: ReturnType<typeof createTestQueryClient>) {
  return function Wrapper({ children }: { children: ReactNode }): ReactElement {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

describe("useWorkOverview", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("stays idle until a userId exists (skipToken)", () => {
    const queryClient = createTestQueryClient();
    const { result } = renderHook(() => useWorkOverview(undefined), {
      wrapper: createWrapper(queryClient),
    });

    expect(result.current.fetchStatus).toBe("idle");
    expect(mockFetchWorkOverview).not.toHaveBeenCalled();
  });

  it("fetches and caches under the namespaced v2 key", async () => {
    mockFetchWorkOverview.mockResolvedValue(overview);
    const queryClient = createTestQueryClient();

    const { result } = renderHook(() => useWorkOverview("user-1"), {
      wrapper: createWrapper(queryClient),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toEqual(overview);
    expect(queryClient.getQueryData(overviewKeys.forUser("user-1"))).toEqual(overview);
  });

  it("surfaces service failures as ApiError", async () => {
    mockFetchWorkOverview.mockRejectedValue(new ApiError("nope", "42501"));
    const queryClient = createTestQueryClient();

    const { result } = renderHook(() => useWorkOverview("user-1"), {
      wrapper: createWrapper(queryClient),
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
    expect(result.current.error).toBeInstanceOf(ApiError);
  });
});
