/**
 * @file Tests: News-Jacking YouTube page — project/search/generate orchestration
 *   plus error state.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks one layer down: the auth facade + the SERVICE. The hooks, React Query,
 * and the presentational form/result all run for real.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import type {
  BrandVoiceOption,
  GeneratedScript,
  NewsArticle,
  YouTubeScriptProject,
} from "@/v2/features/news-jacking-youtube/api";
import { makeAuthState } from "@tests/v2/utils";
import { renderWithProviders } from "@tests/v2/utils";
import { NewsJackingYouTubePage } from "@/v2/pages/NewsJackingYouTubePage";

const mockUseAuth = vi.hoisted(() => vi.fn());
vi.mock("@/shared/auth", () => ({ useAuth: mockUseAuth }));

const mocks = vi.hoisted(() => ({
  fetchProjects: vi.fn<() => Promise<readonly YouTubeScriptProject[]>>(),
  fetchBrandVoices: vi.fn<() => Promise<readonly BrandVoiceOption[]>>(),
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

vi.mock("@/v2/components/notifications/notify", () => ({
  notify: { success: vi.fn(), danger: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

const project: YouTubeScriptProject = {
  id: "p1",
  project_name: "Tech News",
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

const article: NewsArticle = { title: "Big AI breakthrough", url: "https://news/ai", source: "TechTimes" };
const script: GeneratedScript = { script: "Generated script body", hooks: [], thumbnails: [], tags: [] };

async function createAndSelectProject(): Promise<void> {
  await userEvent.type(screen.getByLabelText(/project name/i), "Tech News");
  await userEvent.type(screen.getByLabelText(/your niche/i), "AI");
  await userEvent.click(screen.getByRole("button", { name: /create project/i }));
  await screen.findByRole("button", { name: /find news/i });
}

describe("NewsJackingYouTubePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue(makeAuthState());
    mocks.fetchProjects.mockResolvedValue([]);
    mocks.fetchBrandVoices.mockResolvedValue([]);
    mocks.createProject.mockResolvedValue(project);
    mocks.searchNews.mockResolvedValue([article]);
    mocks.generateScript.mockResolvedValue(script);
  });

  it("shows the idle placeholder before any generation", () => {
    renderWithProviders(<NewsJackingYouTubePage />);
    expect(screen.getByText(/your script will appear here/i)).toBeInTheDocument();
  });

  it("completes the happy path: create → search → select → generate", async () => {
    renderWithProviders(<NewsJackingYouTubePage />);

    await createAndSelectProject();
    expect(mocks.createProject).toHaveBeenCalledWith(
      expect.objectContaining({ projectName: "Tech News", niche: "AI", userId: "test-user-id" }),
    );

    await userEvent.click(screen.getByRole("button", { name: /find news/i }));
    await userEvent.click(await screen.findByRole("button", { name: /big ai breakthrough/i }));
    await userEvent.click(screen.getByRole("button", { name: /generate shorts script/i }));

    expect(await screen.findByText(/generated script body/i)).toBeInTheDocument();
    expect(mocks.generateScript).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: "p1", niche: "AI", scriptType: "shorts" }),
    );
  });

  it("surfaces a clear error and retries on demand", async () => {
    mocks.generateScript.mockRejectedValueOnce(
      new ApiError("Rate limit exceeded.", "generate_script_error"),
    );
    renderWithProviders(<NewsJackingYouTubePage />);

    await createAndSelectProject();
    await userEvent.click(screen.getByRole("button", { name: /find news/i }));
    await userEvent.click(await screen.findByRole("button", { name: /big ai breakthrough/i }));
    await userEvent.click(screen.getByRole("button", { name: /generate shorts script/i }));

    expect(await screen.findByText(/rate limit exceeded/i)).toBeInTheDocument();
    expect(mocks.generateScript).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole("button", { name: /retry/i }));
    await waitFor(() => {
      expect(mocks.generateScript).toHaveBeenCalledTimes(2);
    });
    expect(await screen.findByText(/generated script body/i)).toBeInTheDocument();
  });
});
