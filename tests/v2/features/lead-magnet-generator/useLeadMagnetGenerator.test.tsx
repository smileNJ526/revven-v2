/**
 * @file Tests: Lead Magnet Generator React Query hooks (keys, idle gating, and
 *   list invalidation on mutation success + parallel generation).
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks one layer down: the feature SERVICE (`./api`). The hooks and React Query
 * run for real so key shape, the skipToken idle path, invalidateQueries wiring,
 * and the parallel content+cover generation can be asserted.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { type ReactElement, type ReactNode } from "react";
import { createTestQueryClient } from "@tests/v2/utils";
import {
  leadMagnetKeys,
  useGenerateLeadMagnet,
  useLeadMagnetProject,
  useRecentProjects,
  useSaveProject,
} from "@/v2/features/lead-magnet-generator/useLeadMagnetGenerator";

const api = vi.hoisted(() => ({
  listProjects: vi.fn(),
  getProject: vi.fn(),
  createProject: vi.fn(),
  updateProject: vi.fn(),
  saveProject: vi.fn(),
  deleteProject: vi.fn(),
  generateContent: vi.fn(),
  generateImage: vi.fn(),
  generateFunnel: vi.fn(),
  streamRecommendations: vi.fn(),
  streamTitles: vi.fn(),
}));
vi.mock("@/v2/features/lead-magnet-generator/api", () => api);

function makeWrapper(client = createTestQueryClient()) {
  return function Wrapper({ children }: { children: ReactNode }): ReactElement {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("leadMagnetKeys", () => {
  it("namespaces every key under [v2, leadMagnet]", () => {
    expect(leadMagnetKeys.root).toEqual(["v2", "leadMagnet"]);
    expect(leadMagnetKeys.projects).toEqual(["v2", "leadMagnet", "projects"]);
    expect(leadMagnetKeys.project("abc")).toEqual(["v2", "leadMagnet", "project", "abc"]);
  });
});

describe("useRecentProjects / useLeadMagnetProject", () => {
  it("loads recent projects through the service", async () => {
    api.listProjects.mockResolvedValue([{ id: "lm-1", title: "One" }]);
    const { result } = renderHook(() => useRecentProjects(), { wrapper: makeWrapper() });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(api.listProjects).toHaveBeenCalledTimes(1);
  });

  it("stays idle when no id is provided", () => {
    const { result } = renderHook(() => useLeadMagnetProject(null), { wrapper: makeWrapper() });
    expect(result.current.fetchStatus).toBe("idle");
    expect(api.getProject).not.toHaveBeenCalled();
  });
});

describe("useSaveProject", () => {
  it("saves then invalidates the projects list", async () => {
    api.saveProject.mockResolvedValue({ id: "lm-9" });
    const client = createTestQueryClient();
    const spy = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(() => useSaveProject(), { wrapper: makeWrapper(client) });

    await result.current.mutateAsync({ id: null, input: {} as never });

    expect(api.saveProject).toHaveBeenCalledWith(null, expect.anything());
    expect(spy).toHaveBeenCalledWith({ queryKey: leadMagnetKeys.projects });
  });
});

describe("useGenerateLeadMagnet", () => {
  it("generates content and cover image in parallel", async () => {
    api.generateContent.mockResolvedValue({ title: "Made" });
    api.generateImage.mockResolvedValue("data:image/png;base64,AAAA");
    const { result } = renderHook(() => useGenerateLeadMagnet(), { wrapper: makeWrapper() });

    const generated = await result.current.mutateAsync({
      title: "Made",
      businessInfo: {
        industry: "SaaS",
        idealCustomer: "Founders",
        mainProblem: "Churn",
        customerJourney: "",
        preferredType: "",
        targetLanguage: "en-US",
      },
      templateId: null,
    });

    expect(generated.content).toEqual({ title: "Made" });
    expect(generated.coverImage).toBe("data:image/png;base64,AAAA");
    expect(api.generateContent).toHaveBeenCalledTimes(1);
    expect(api.generateImage).toHaveBeenCalledTimes(1);
  });
});
