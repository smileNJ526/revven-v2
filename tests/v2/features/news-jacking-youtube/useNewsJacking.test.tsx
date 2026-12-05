/**
 * @file Tests (news-jacking-youtube): React Query bindings.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the service module
 * ("@/v2/features/news-jacking-youtube/api").
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import { createTestQueryClient } from "@tests/v2/utils";
import type {
  BrandVoiceOption,
  GeneratedScript,
  NewsArticle,
  YouTubeScriptProject,
} from "@/v2/features/news-jacking-youtube/api";
import {
  newsJackingKeys,
  useBrandVoices,
  useCreateProject,
  useGenerateScript,
  useProjects,
  useSearchNews,
} from "@/v2/features/news-jacking-youtube/useNewsJacking";

const mocks = vi.hoisted(() => ({
  fetchProjects: vi.fn<(userId: string) => Promise<readonly YouTubeScriptProject[]>>(),
  fetchBrandVoices: vi.fn<(userId: string) => Promise<readonly BrandVoiceOption[]>>(),
  searchNews: vi.fn<() => Promise<readonly NewsArticle[]>>(),
  generateScript: vi.fn<() => Promise<GeneratedScript>>(),
  createProject: vi.fn<() => Promise<YouTubeScriptProject>>(),
}));

vi.mock("@/v2/features/news-jacking-youtube/api", () => ({
  fetchProjects: mocks.fetchProjects,
  fetchBrandVoices: mocks.fetchBrandVoices,
  searchNews: mocks.searchNews,
  generateScript: mocks.generateScript,
  createProject: mocks.createProject,
}));

function createWrapper(queryClient: ReturnType<typeof createTestQueryClient>) {
  return function Wrapper({ children }: { children: ReactNode }): ReactElement {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

const project: YouTubeScriptProject = {
  id: "p1",
  project_name: "Tech",
  niche: "AI",
  brand_voice_id: null,
  news_article_title: null,
  news_article_url: null,
  news_article_summary: null,
  news_source: null,
  news_published_at: null,
  script_type: "shorts",
  angle: null,
  target_duration: null,
  generated_script: null,
  generated_hooks: null,
  thumbnail_ideas: null,
  seo_tags: null,
  created_at: "2026-01-01",
  updated_at: "2026-01-01",
};

describe("news-jacking hooks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("useProjects stays idle until a userId exists (skipToken)", () => {
    const queryClient = createTestQueryClient();
    const { result } = renderHook(() => useProjects(undefined), {
      wrapper: createWrapper(queryClient),
    });
    expect(result.current.fetchStatus).toBe("idle");
    expect(mocks.fetchProjects).not.toHaveBeenCalled();
  });

  it("useProjects fetches and caches under the namespaced key", async () => {
    mocks.fetchProjects.mockResolvedValue([project]);
    const queryClient = createTestQueryClient();
    const { result } = renderHook(() => useProjects("user-1"), {
      wrapper: createWrapper(queryClient),
    });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(queryClient.getQueryData(newsJackingKeys.projects("user-1"))).toEqual([project]);
  });

  it("useBrandVoices fetches for a user", async () => {
    mocks.fetchBrandVoices.mockResolvedValue([]);
    const queryClient = createTestQueryClient();
    const { result } = renderHook(() => useBrandVoices("user-1"), {
      wrapper: createWrapper(queryClient),
    });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(mocks.fetchBrandVoices).toHaveBeenCalledWith("user-1");
  });

  it("useSearchNews resolves articles", async () => {
    mocks.searchNews.mockResolvedValue([{ title: "A", url: "u", source: "s" }]);
    const queryClient = createTestQueryClient();
    const { result } = renderHook(() => useSearchNews(), {
      wrapper: createWrapper(queryClient),
    });
    result.current.mutate({ query: "q", fromDate: "2026-01-01" });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toHaveLength(1);
  });

  it("useGenerateScript surfaces service failures as ApiError", async () => {
    mocks.generateScript.mockRejectedValue(new ApiError("nope", "generate_script_error"));
    const queryClient = createTestQueryClient();
    const { result } = renderHook(() => useGenerateScript(), {
      wrapper: createWrapper(queryClient),
    });
    result.current.mutate({
      newsArticle: { title: "A", url: "u", source: "s" },
      scriptType: "shorts",
      niche: "AI",
      angle: null,
      targetDuration: "10-15 minutes",
      brandVoiceId: null,
      projectId: "p1",
    });
    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
    expect(result.current.error).toBeInstanceOf(ApiError);
  });

  it("useCreateProject invalidates the owner's projects on success", async () => {
    mocks.createProject.mockResolvedValue(project);
    const queryClient = createTestQueryClient();
    const spy = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useCreateProject(), {
      wrapper: createWrapper(queryClient),
    });
    result.current.mutate({
      userId: "user-1",
      projectName: "Tech",
      niche: "AI",
      brandVoiceId: null,
    });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(spy).toHaveBeenCalledWith({ queryKey: newsJackingKeys.projects("user-1") });
  });
});
