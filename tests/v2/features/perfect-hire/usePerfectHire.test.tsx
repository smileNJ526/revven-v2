/**
 * @file Tests (perfect-hire): the React Query hooks — mutations, queries, and
 *   list invalidation after delete.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the sibling service (`./api`, intercepted via
 * its alias). React Query runs for real inside a test client.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { HirePosting } from "@/v2/features/perfect-hire/api";
import {
  perfectHireKeys,
  useDeleteHirePosting,
  useGenerateHirePosting,
  useHirePosting,
  useHirePostings,
} from "@/v2/features/perfect-hire/usePerfectHire";
import { createTestQueryClient } from "@tests/v2/utils";

const api = vi.hoisted(() => ({
  generateHirePosting: vi.fn(),
  fetchHirePosting: vi.fn(),
  listHirePostings: vi.fn(),
  deleteHirePosting: vi.fn(),
}));
vi.mock("@/v2/features/perfect-hire/api", () => api);

const posting: HirePosting = {
  id: "hp1",
  createdAt: "2026-01-01T00:00:00.000Z",
  initialDescription: "help",
  budgetRange: "$1,000-$2,000/month",
  content: null,
};

function makeWrapper(): {
  wrapper: ({ children }: { children: ReactNode }) => ReactElement;
  client: ReturnType<typeof createTestQueryClient>;
} {
  const client = createTestQueryClient();
  function wrapper({ children }: { children: ReactNode }): ReactElement {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }
  return { wrapper, client };
}

describe("usePerfectHire hooks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("useGenerateHirePosting calls the service and returns the id", async () => {
    api.generateHirePosting.mockResolvedValue({ postingId: "hp1" });
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useGenerateHirePosting(), { wrapper });

    result.current.mutate({
      initialDescription: "help me",
      hours: "a",
      experience: "b",
      budget: "c",
      goal: "d",
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toEqual({ postingId: "hp1" });
  });

  it("useHirePosting stays idle when id is undefined", () => {
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useHirePosting(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe("idle");
    expect(api.fetchHirePosting).not.toHaveBeenCalled();
  });

  it("useHirePosting fetches by id", async () => {
    api.fetchHirePosting.mockResolvedValue(posting);
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useHirePosting("hp1"), { wrapper });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(api.fetchHirePosting).toHaveBeenCalledWith("hp1");
  });

  it("useHirePostings stays idle without a user id", () => {
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useHirePostings(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe("idle");
    expect(api.listHirePostings).not.toHaveBeenCalled();
  });

  it("useHirePostings lists for a user", async () => {
    api.listHirePostings.mockResolvedValue([posting]);
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useHirePostings("u1"), { wrapper });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(api.listHirePostings).toHaveBeenCalledWith("u1");
  });

  it("useDeleteHirePosting invalidates the user's list on success", async () => {
    api.deleteHirePosting.mockResolvedValue(undefined);
    const { wrapper, client } = makeWrapper();
    const spy = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(() => useDeleteHirePosting("u1"), { wrapper });

    result.current.mutate("hp1");
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(api.deleteHirePosting).toHaveBeenCalledWith("hp1");
    expect(spy).toHaveBeenCalledWith({ queryKey: perfectHireKeys.list("u1") });
  });
});
