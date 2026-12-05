/**
 * @file Tests (vsl-generator): the query + mutation hooks.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the service module ("@/v2/features/vsl-generator/api").
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import { createTestQueryClient } from "@tests/v2/utils";
import type { VslProject } from "@/v2/features/vsl-generator/api";
import {
  useDeleteProject,
  useGenerateScript,
  useProjects,
  useSaveProject,
  vslGeneratorKeys,
} from "@/v2/features/vsl-generator/useVslGenerator";

const mocks = vi.hoisted(() => ({
  fetchProjects: vi.fn(),
  saveProject: vi.fn(),
  deleteProject: vi.fn(),
  generateScript: vi.fn(),
}));

vi.mock("@/v2/features/vsl-generator/api", () => mocks);

const project: VslProject = {
  id: "p1",
  projectName: "My VSL",
  mode: "simple",
  productName: "Widget",
  whatItDoes: "",
  monthlyPrice: null,
  annualPrice: null,
  targetAudience: "",
  mainBenefit: "",
  uniqueMechanism: "",
  mainProblem: "",
  whatTheyTried: "",
  dreamOutcome: "",
  vslLength: "12-15 min",
  tone: "Professional",
  energyLevel: 7,
  guarantee: "30 Days",
  generatedScript: null,
};

function createWrapper(queryClient: ReturnType<typeof createTestQueryClient>) {
  return function Wrapper({ children }: { children: ReactNode }): ReactElement {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

describe("useVslGenerator", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("exposes stable namespaced keys", () => {
    expect(vslGeneratorKeys.projects("u1")).toEqual(["v2", "vslGenerator", "projects", "u1"]);
    expect(vslGeneratorKeys.generate).toEqual(["v2", "vslGenerator", "generate"]);
  });

  it("stays idle when userId is undefined", () => {
    const { result } = renderHook(() => useProjects(undefined), {
      wrapper: createWrapper(createTestQueryClient()),
    });
    expect(result.current.fetchStatus).toBe("idle");
    expect(mocks.fetchProjects).not.toHaveBeenCalled();
  });

  it("fetches projects for a signed-in user", async () => {
    mocks.fetchProjects.mockResolvedValue([project]);
    const { result } = renderHook(() => useProjects("u1"), {
      wrapper: createWrapper(createTestQueryClient()),
    });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toEqual([project]);
    expect(mocks.fetchProjects).toHaveBeenCalledWith("u1");
  });

  it("saves a project via the mutation", async () => {
    mocks.saveProject.mockResolvedValue(project);
    const { result } = renderHook(() => useSaveProject(), {
      wrapper: createWrapper(createTestQueryClient()),
    });
    result.current.mutate({ userId: "u1", draft: { ...project }, projectId: null });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toEqual(project);
  });

  it("deletes a project via the mutation", async () => {
    mocks.deleteProject.mockResolvedValue(undefined);
    const { result } = renderHook(() => useDeleteProject(), {
      wrapper: createWrapper(createTestQueryClient()),
    });
    result.current.mutate("p1");
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(mocks.deleteProject).toHaveBeenCalledWith("p1");
  });

  it("generates a script and returns it", async () => {
    mocks.generateScript.mockResolvedValue("the script");
    const { result } = renderHook(() => useGenerateScript(), {
      wrapper: createWrapper(createTestQueryClient()),
    });
    result.current.mutate({ project });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toBe("the script");
  });

  it("surfaces generation failures as ApiError", async () => {
    mocks.generateScript.mockRejectedValue(new ApiError("nope", "generate_vsl_error"));
    const { result } = renderHook(() => useGenerateScript(), {
      wrapper: createWrapper(createTestQueryClient()),
    });
    result.current.mutate({ project });
    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
    expect(result.current.error).toBeInstanceOf(ApiError);
  });
});
