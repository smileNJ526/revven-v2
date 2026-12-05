/**
 * @file Tests (persona-generator): the React Query hooks — generate/save/delete
 *   mutations and the saved-projects query.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks one layer down: the sibling SERVICE. React Query runs for real inside a
 * test QueryClient provider.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PersonaInput, PersonaProject, PersonaResult } from "@/v2/features/persona-generator/api";
import {
  personaGeneratorKeys,
  useDeletePersonaProject,
  useGeneratePersona,
  usePersonaProjects,
  useSavePersonaProject,
} from "@/v2/features/persona-generator/usePersonaGenerator";
import { createTestQueryClient } from "@tests/v2/utils";

const mocks = vi.hoisted(() => ({
  generatePersona: vi.fn<(...args: unknown[]) => Promise<PersonaResult>>(),
  savePersonaProject: vi.fn<(...args: unknown[]) => Promise<void>>(),
  fetchPersonaProjects: vi.fn<(userId: string) => Promise<PersonaProject[]>>(),
  deletePersonaProject: vi.fn<(id: string) => Promise<void>>(),
}));

vi.mock("@/v2/features/persona-generator/api", () => ({
  generatePersona: mocks.generatePersona,
  savePersonaProject: mocks.savePersonaProject,
  fetchPersonaProjects: mocks.fetchPersonaProjects,
  deletePersonaProject: mocks.deletePersonaProject,
}));

function wrapper({ children }: { children: ReactNode }): ReactElement {
  const client = createTestQueryClient();
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const input: PersonaInput = {
  industry: "SaaS",
  productService: "CRM",
  pricePoint: "Mid-Market",
  targetMarket: "",
  currentInsights: "",
  geoFocus: "",
};

describe("personaGeneratorKeys", () => {
  it("namespaces every key under ['v2','personaGenerator']", () => {
    expect(personaGeneratorKeys.root).toEqual(["v2", "personaGenerator"]);
    expect(personaGeneratorKeys.projects("u1")).toEqual([
      "v2",
      "personaGenerator",
      "projects",
      "u1",
    ]);
    expect(personaGeneratorKeys.generate).toEqual(["v2", "personaGenerator", "generate"]);
  });
});

describe("useGeneratePersona", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("calls the service with the args and returns the result", async () => {
    mocks.generatePersona.mockResolvedValue({ personas: "### PERSONA 1: Alice" });
    const { result } = renderHook(() => useGeneratePersona(), { wrapper });

    result.current.mutate({ input, personaNumber: 1, previousPersonas: "seed" });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(mocks.generatePersona).toHaveBeenCalledWith(input, 1, "seed");
    expect(result.current.data).toEqual({ personas: "### PERSONA 1: Alice" });
  });
});

describe("useSavePersonaProject", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("calls the service with user id, input, and content", async () => {
    mocks.savePersonaProject.mockResolvedValue();
    const { result } = renderHook(() => useSavePersonaProject(), { wrapper });

    result.current.mutate({ userId: "u1", input, generatedContent: "all" });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(mocks.savePersonaProject).toHaveBeenCalledWith("u1", input, "all");
  });
});

describe("useDeletePersonaProject", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("calls the service with the id", async () => {
    mocks.deletePersonaProject.mockResolvedValue();
    const { result } = renderHook(() => useDeletePersonaProject(), { wrapper });

    result.current.mutate("p1");

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(mocks.deletePersonaProject).toHaveBeenCalledWith("p1");
  });
});

describe("usePersonaProjects", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("stays idle (skipToken) when userId is undefined", () => {
    const { result } = renderHook(() => usePersonaProjects(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe("idle");
    expect(mocks.fetchPersonaProjects).not.toHaveBeenCalled();
  });

  it("fetches the projects for a signed-in user", async () => {
    const rows = [{ id: "p1" }] as PersonaProject[];
    mocks.fetchPersonaProjects.mockResolvedValue(rows);
    const { result } = renderHook(() => usePersonaProjects("u1"), { wrapper });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(mocks.fetchPersonaProjects).toHaveBeenCalledWith("u1");
    expect(result.current.data).toEqual(rows);
  });
});
