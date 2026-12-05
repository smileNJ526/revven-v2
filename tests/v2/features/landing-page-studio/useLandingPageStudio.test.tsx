/**
 * @file Tests: Landing Page Studio React Query hooks (keys, skipToken gating,
 *   and list invalidation on mutation success).
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks one layer down: the feature SERVICE (`./api`). The hooks and React Query
 * run for real so key shape, the skipToken idle path, and invalidateQueries
 * wiring can be asserted.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { type ReactElement, type ReactNode } from "react";
import { createTestQueryClient } from "@tests/v2/utils";
import {
  landingPageStudioKeys,
  useDeleteProject,
  useGenerateCopy,
  useProject,
  useProjects,
  useResendLeadMagnet,
  useSaveDraft,
} from "@/v2/features/landing-page-studio/useLandingPageStudio";

const api = vi.hoisted(() => ({
  listProjects: vi.fn(),
  listSubmissions: vi.fn(),
  getProject: vi.fn(),
  createProject: vi.fn(),
  updateProject: vi.fn(),
  saveDraft: vi.fn(),
  deleteProject: vi.fn(),
  uploadLogo: vi.fn(),
  generateCopy: vi.fn(),
  publishProject: vi.fn(),
  unpublishProject: vi.fn(),
  resendLeadMagnet: vi.fn(),
}));
vi.mock("@/v2/features/landing-page-studio/api", () => api);

function makeWrapper(client = createTestQueryClient()) {
  return function Wrapper({ children }: { children: ReactNode }): ReactElement {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("landingPageStudioKeys", () => {
  it("namespaces every key under [v2, landingPageStudio]", () => {
    expect(landingPageStudioKeys.root).toEqual(["v2", "landingPageStudio"]);
    expect(landingPageStudioKeys.projects).toEqual(["v2", "landingPageStudio", "projects"]);
    expect(landingPageStudioKeys.submissions).toEqual(["v2", "landingPageStudio", "submissions"]);
    expect(landingPageStudioKeys.project("abc")).toEqual([
      "v2",
      "landingPageStudio",
      "project",
      "abc",
    ]);
  });
});

describe("useProjects / useProject", () => {
  it("loads projects through the service", async () => {
    api.listProjects.mockResolvedValue([{ id: "p1" }]);
    const { result } = renderHook(() => useProjects(), { wrapper: makeWrapper() });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toEqual([{ id: "p1" }]);
  });

  it("stays idle and does not fetch when the id is null", () => {
    const { result } = renderHook(() => useProject(null), { wrapper: makeWrapper() });
    expect(api.getProject).not.toHaveBeenCalled();
    expect(result.current.fetchStatus).toBe("idle");
  });

  it("fetches a single project when an id is provided", async () => {
    api.getProject.mockResolvedValue({ id: "p9" });
    const { result } = renderHook(() => useProject("p9"), { wrapper: makeWrapper() });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(api.getProject).toHaveBeenCalledWith("p9");
  });
});

describe("mutations invalidate the right list", () => {
  it("useSaveDraft invalidates the projects list on success", async () => {
    api.saveDraft.mockResolvedValue({ id: "p1" });
    const client = createTestQueryClient();
    const spy = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(() => useSaveDraft(), { wrapper: makeWrapper(client) });
    result.current.mutate({ id: null, input: {} as never });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(spy).toHaveBeenCalledWith({ queryKey: landingPageStudioKeys.projects });
  });

  it("useDeleteProject invalidates the projects list on success", async () => {
    api.deleteProject.mockResolvedValue(undefined);
    const client = createTestQueryClient();
    const spy = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(() => useDeleteProject(), { wrapper: makeWrapper(client) });
    result.current.mutate("p1");
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(spy).toHaveBeenCalledWith({ queryKey: landingPageStudioKeys.projects });
  });

  it("useResendLeadMagnet invalidates the submissions list on success", async () => {
    api.resendLeadMagnet.mockResolvedValue(undefined);
    const client = createTestQueryClient();
    const spy = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(() => useResendLeadMagnet(), { wrapper: makeWrapper(client) });
    result.current.mutate({ submissionId: "s1", email: "a@b.com", firstName: null });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(spy).toHaveBeenCalledWith({ queryKey: landingPageStudioKeys.submissions });
  });

  it("useGenerateCopy resolves without touching the cache", async () => {
    api.generateCopy.mockResolvedValue({ hero: { headline: "H" } });
    const { result } = renderHook(() => useGenerateCopy(), { wrapper: makeWrapper() });
    result.current.mutate({ businessInfo: {} as never });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toEqual({ hero: { headline: "H" } });
  });
});
