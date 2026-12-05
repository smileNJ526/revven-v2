/**
 * @file Tests (T4): profile query hook — keys, conditional fetch, error surface.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the service module ("@/v2/features/profile/api"). React Query runs
 * for real against a test QueryClient.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import { createTestQueryClient, makeProfile } from "@tests/v2/utils";
import type { ProfileSummary } from "@/v2/features/profile/api";
import { profileKeys, useProfileSummary } from "@/v2/features/profile/useProfile";

const mockFetchProfileSummary = vi.hoisted(() =>
  vi.fn<(userId: string) => Promise<ProfileSummary | null>>(),
);

vi.mock("@/v2/features/profile/api", () => ({
  fetchProfileSummary: mockFetchProfileSummary,
}));

function createWrapper(queryClient: ReturnType<typeof createTestQueryClient>) {
  return function Wrapper({ children }: { children: ReactNode }): ReactElement {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

describe("useProfileSummary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("does not fetch until a userId exists (skipToken)", () => {
    const queryClient = createTestQueryClient();
    const { result } = renderHook(() => useProfileSummary(undefined), {
      wrapper: createWrapper(queryClient),
    });

    expect(result.current.fetchStatus).toBe("idle");
    expect(mockFetchProfileSummary).not.toHaveBeenCalled();
  });

  it("fetches by userId and caches under the namespaced v2 key", async () => {
    const profile = makeProfile();
    mockFetchProfileSummary.mockResolvedValue(profile);
    const queryClient = createTestQueryClient();

    const { result } = renderHook(() => useProfileSummary(profile.id), {
      wrapper: createWrapper(queryClient),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toEqual(profile);
    expect(mockFetchProfileSummary).toHaveBeenCalledWith(profile.id);
    expect(queryClient.getQueryData(profileKeys.summary(profile.id))).toEqual(profile);
  });

  it("surfaces service failures as ApiError", async () => {
    mockFetchProfileSummary.mockRejectedValue(new ApiError("permission denied", "42501"));
    const queryClient = createTestQueryClient();

    const { result } = renderHook(() => useProfileSummary("user-1"), {
      wrapper: createWrapper(queryClient),
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
    expect(result.current.error).toBeInstanceOf(ApiError);
  });
});
