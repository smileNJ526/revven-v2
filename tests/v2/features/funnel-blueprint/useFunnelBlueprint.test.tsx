/**
 * @file Tests (funnel-blueprint): the React Query hooks — query/mutation wiring
 *   and namespaced keys.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks the sibling service (`@/v2/features/funnel-blueprint/api`); React Query
 * runs for real via a test QueryClient.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CreateProjectInput, FunnelProject } from "@/v2/features/funnel-blueprint/api";
import {
  funnelBlueprintKeys,
  useCreateProject,
  useEntitlement,
  useGenerateBlueprint,
  useProjects,
} from "@/v2/features/funnel-blueprint/useFunnelBlueprint";
import { createTestQueryClient } from "@tests/v2/utils";

const mocks = vi.hoisted(() => ({
  fetchEntitlement: vi.fn(),
  fetchProjects: vi.fn(),
  createProject: vi.fn(),
  generateBlueprint: vi.fn(),
}));

vi.mock("@/v2/features/funnel-blueprint/api", () => ({
  fetchEntitlement: mocks.fetchEntitlement,
  fetchProjects: mocks.fetchProjects,
  createProject: mocks.createProject,
  generateBlueprint: mocks.generateBlueprint,
}));

function wrapper(): (props: { children: ReactNode }) => ReactElement {
  const client = createTestQueryClient();
  return ({ children }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

const project: FunnelProject = {
  id: "p1",
  name: "Launch",
  business_name: "Acme",
  industry: "SaaS",
  target_market: "SMBs",
  status: "draft",
  executive_summary: null,
  selected_competitor_ids: ["c1"],
  created_at: null,
  updated_at: null,
};

describe("useFunnelBlueprint hooks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("exposes namespaced keys", () => {
    expect(funnelBlueprintKeys.root).toEqual(["v2", "funnelBlueprint"]);
    expect(funnelBlueprintKeys.projects("u1")).toEqual([
      "v2",
      "funnelBlueprint",
      "projects",
      "u1",
    ]);
  });

  it("useEntitlement reads the entitlement for a user", async () => {
    mocks.fetchEntitlement.mockResolvedValue({ entitled: true });
    const { result } = renderHook(() => useEntitlement("u1"), { wrapper: wrapper() });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toEqual({ entitled: true });
    expect(mocks.fetchEntitlement).toHaveBeenCalledWith("u1");
  });

  it("useEntitlement stays idle without a user id", () => {
    const { result } = renderHook(() => useEntitlement(undefined), { wrapper: wrapper() });
    expect(mocks.fetchEntitlement).not.toHaveBeenCalled();
    expect(result.current.fetchStatus).toBe("idle");
  });

  it("useProjects lists the user's projects", async () => {
    mocks.fetchProjects.mockResolvedValue([project]);
    const { result } = renderHook(() => useProjects("u1"), { wrapper: wrapper() });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toEqual([project]);
  });

  it("useCreateProject calls the service with the user id", async () => {
    mocks.createProject.mockResolvedValue(project);
    const { result } = renderHook(() => useCreateProject("u1"), { wrapper: wrapper() });
    const input: CreateProjectInput = {
      name: "Launch",
      businessName: "Acme",
      industry: "SaaS",
      targetMarket: "SMBs",
      currentFunnelStage: "no_funnel",
      competitorIds: ["c1"],
    };
    result.current.mutate(input);
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(mocks.createProject).toHaveBeenCalledWith("u1", input);
  });

  it("useGenerateBlueprint calls the service with the project", async () => {
    mocks.generateBlueprint.mockResolvedValue(undefined);
    const { result } = renderHook(() => useGenerateBlueprint(), { wrapper: wrapper() });
    result.current.mutate(project);
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(mocks.generateBlueprint).toHaveBeenCalledWith(project);
  });
});
