/**
 * @file Tests: Newsletter Generator page — projects load/empty/error, news fetch,
 *   article selection, and draft generation orchestration.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks one layer down: the SERVICE. The hooks, React Query, and the
 * presentational form/result all run for real. The notify sibling is mocked to
 * keep sonner out of the test.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import type {
  NewsArticle,
  NewsletterProject,
} from "@/v2/features/newsletter-generator/api";
import { NewsletterGeneratorPage } from "@/v2/pages/NewsletterGeneratorPage";
import { renderWithProviders } from "@tests/v2/utils";

const api = vi.hoisted(() => ({
  listProjects: vi.fn(),
  listKnowledgeBases: vi.fn(),
  createProject: vi.fn(),
  updateProject: vi.fn(),
  deleteProject: vi.fn(),
  fetchNews: vi.fn(),
  generateNewsletter: vi.fn(),
}));

vi.mock("@/v2/features/newsletter-generator/api", () => api);

vi.mock("@/v2/components/notifications/notify", () => ({
  notify: { success: vi.fn(), danger: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

const project: NewsletterProject = {
  id: "p1",
  projectName: "Fintech Roundup",
  newsletterName: "The Brief",
  industry: "fintech",
  targetAudience: "founders",
  tone: "Professional",
  defaultArticles: 5,
  defaultDateRange: "Last Week",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const articles: readonly NewsArticle[] = [
  { title: "Alpha news", description: "d", url: "u1", source: "S1", publishedAt: "p" },
  { title: "Beta news", description: "d", url: "u2", source: "S2", publishedAt: "p" },
];

beforeEach(() => {
  vi.clearAllMocks();
  api.listKnowledgeBases.mockResolvedValue([]);
});

describe("NewsletterGeneratorPage", () => {
  it("shows the empty state when there are no projects", async () => {
    api.listProjects.mockResolvedValue([]);
    renderWithProviders(<NewsletterGeneratorPage />);

    expect(await screen.findByText(/no projects configured/i)).toBeInTheDocument();
  });

  it("surfaces a projects load error with retry", async () => {
    api.listProjects.mockRejectedValue(new ApiError("db down", "unknown"));
    renderWithProviders(<NewsletterGeneratorPage />);

    expect(await screen.findByText(/db down/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /retry/i })).toBeInTheDocument();
  });

  it("fetches news, selects articles, and generates a draft (happy path)", async () => {
    api.listProjects.mockResolvedValue([project]);
    api.fetchNews.mockResolvedValue(articles);
    api.generateNewsletter.mockResolvedValue("# Weekly Brief");
    renderWithProviders(<NewsletterGeneratorPage />);

    await screen.findByRole("combobox", { name: /project/i });

    await userEvent.click(screen.getByRole("button", { name: /fetch news/i }));

    expect(await screen.findByText("Alpha news")).toBeInTheDocument();
    // defaultArticles=5 preselects both; generate is enabled.
    await userEvent.click(screen.getByRole("button", { name: /^generate newsletter$/i }));

    expect(await screen.findByRole("heading", { name: /weekly brief/i })).toBeInTheDocument();
    expect(api.generateNewsletter).toHaveBeenCalledWith(
      expect.objectContaining({ project: expect.objectContaining({ id: "p1" }) as unknown }),
    );
  });

  it("shows the create form when New Project is clicked", async () => {
    api.listProjects.mockResolvedValue([project]);
    renderWithProviders(<NewsletterGeneratorPage />);

    await screen.findByRole("combobox", { name: /project/i });
    await userEvent.click(screen.getByRole("button", { name: /new project/i }));

    expect(await screen.findByRole("form", { name: /newsletter project/i })).toBeInTheDocument();
  });

  it("creates a project from the empty state", async () => {
    api.listProjects.mockResolvedValue([]);
    api.createProject.mockResolvedValue(project);
    renderWithProviders(<NewsletterGeneratorPage />);

    await userEvent.click(await screen.findByRole("button", { name: /create project/i }));

    await userEvent.type(screen.getByLabelText(/project name/i), "Fintech Roundup");
    await userEvent.type(screen.getByLabelText(/newsletter name/i), "The Brief");
    await userEvent.type(screen.getByLabelText(/industry/i), "fintech");
    await userEvent.type(screen.getByLabelText(/target audience/i), "founders");
    await userEvent.click(screen.getByRole("button", { name: /save project/i }));

    await waitFor(() => {
      expect(api.createProject).toHaveBeenCalledTimes(1);
    });
  });
});
