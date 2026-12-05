/**
 * @file Tests (newsletter-generator): the React Query bindings — query success
 *   and mutation success (with list invalidation).
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks the sibling service (`@/v2/features/newsletter-generator/api`); the hooks
 * and React Query run for real.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  NewsletterProject,
  NewsletterProjectInput,
} from "@/v2/features/newsletter-generator/api";
import {
  newsletterGeneratorKeys,
  useCreateProject,
  useDeleteProject,
  useFetchNews,
  useGenerateNewsletter,
  useProjects,
} from "@/v2/features/newsletter-generator/useNewsletterGenerator";
import { createTestQueryClient } from "@tests/v2/utils";

const mocks = vi.hoisted(() => ({
  listProjects: vi.fn(),
  listKnowledgeBases: vi.fn(),
  createProject: vi.fn(),
  deleteProject: vi.fn(),
  fetchNews: vi.fn(),
  generateNewsletter: vi.fn(),
}));

vi.mock("@/v2/features/newsletter-generator/api", () => mocks);

const project: NewsletterProject = {
  id: "p1",
  projectName: "P",
  newsletterName: "N",
  industry: "i",
  targetAudience: "a",
  tone: "Professional",
  defaultArticles: 5,
  defaultDateRange: "Last Week",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const input: NewsletterProjectInput = {
  projectName: "P",
  newsletterName: "N",
  industry: "i",
  targetAudience: "a",
  tone: "Professional",
  defaultArticles: 5,
  defaultDateRange: "Last Week",
};

function wrapperWith(client = createTestQueryClient()): (props: { children: ReactNode }) => ReactElement {
  return function Wrapper({ children }: { children: ReactNode }): ReactElement {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("useProjects", () => {
  it("returns the fetched projects", async () => {
    mocks.listProjects.mockResolvedValue([project]);
    const { result } = renderHook(() => useProjects(), { wrapper: wrapperWith() });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toEqual([project]);
  });
});

describe("useCreateProject", () => {
  it("invalidates the projects query on success", async () => {
    const client = createTestQueryClient();
    const spy = vi.spyOn(client, "invalidateQueries");
    mocks.createProject.mockResolvedValue(project);

    const { result } = renderHook(() => useCreateProject(), { wrapper: wrapperWith(client) });
    result.current.mutate(input);

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(spy).toHaveBeenCalledWith({ queryKey: newsletterGeneratorKeys.projects });
  });
});

describe("useDeleteProject", () => {
  it("calls the service with the id", async () => {
    mocks.deleteProject.mockResolvedValue(undefined);
    const { result } = renderHook(() => useDeleteProject(), { wrapper: wrapperWith() });
    result.current.mutate("p1");
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(mocks.deleteProject).toHaveBeenCalledWith("p1");
  });
});

describe("useFetchNews", () => {
  it("returns fetched articles", async () => {
    mocks.fetchNews.mockResolvedValue([{ title: "A", description: "d", url: "u", source: "s", publishedAt: "p" }]);
    const { result } = renderHook(() => useFetchNews(), { wrapper: wrapperWith() });
    result.current.mutate({ query: "x", dateRange: "Today" });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toHaveLength(1);
  });
});

describe("useGenerateNewsletter", () => {
  it("returns the generated draft", async () => {
    mocks.generateNewsletter.mockResolvedValue("# Draft");
    const { result } = renderHook(() => useGenerateNewsletter(), { wrapper: wrapperWith() });
    result.current.mutate({ articles: [], project });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toBe("# Draft");
  });
});
