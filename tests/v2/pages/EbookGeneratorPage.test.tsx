/**
 * @file Tests: Ebook Generator page — landing (recent + start new) and the
 *   resume-by-:id load path.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks one layer down: the SERVICE (ebook-generator api), `@/shared/auth`, and
 * react-router's useNavigate. The hooks, React Query, and presentational
 * components all run for real. The `:id` param is supplied via the route.
 */
import { Route, Routes } from "react-router";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { V2_BASE } from "@/v2/api/basePath";
import type { EbookDraft } from "@/v2/features/ebook-generator/api";
import { makeAuthState } from "@tests/v2/utils";
import { renderWithProviders } from "@tests/v2/utils";
import { EbookGeneratorPage } from "@/v2/pages/EbookGeneratorPage";

const navigate = vi.hoisted(() => vi.fn());
vi.mock("react-router", async () => {
  const actual = await vi.importActual<typeof import("react-router")>("react-router");
  return { ...actual, useNavigate: () => navigate };
});

const mockUseAuth = vi.hoisted(() => vi.fn());
vi.mock("@/shared/auth", () => ({ useAuth: mockUseAuth }));

const api = vi.hoisted(() => ({
  generateTitles: vi.fn(),
  generateCover: vi.fn(),
  generateTableOfContents: vi.fn(),
  fetchKnowledgeBaseContext: vi.fn(),
  listKnowledgeBases: vi.fn(),
  streamChapter: vi.fn(),
  exportEbook: vi.fn(),
  translateEbook: vi.fn(),
  loadProject: vi.fn(),
  saveProject: vi.fn(),
  saveChapters: vi.fn(),
  listRecentProjects: vi.fn(),
  deleteProject: vi.fn(),
  publishShareLink: vi.fn(),
  uploadChapterImage: vi.fn(),
  CONTENT_POLICY_CODE: "content_policy",
}));
vi.mock("@/v2/features/ebook-generator/api", () => api);

vi.mock("@/v2/components/notifications/notify", () => ({
  notify: { success: vi.fn(), danger: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

const savedDraft: EbookDraft = {
  id: "book-1",
  title: "Resumed Book",
  authorName: "Author",
  topic: "Topic",
  targetAudience: "Audience",
  tone: "professional",
  language: "English",
  numChapters: 8,
  kbId: null,
  ctaEnabled: false,
  ctaText: "",
  ctaUrl: "",
  bookCoverUrl: null,
  tableOfContents: [],
  chapters: [],
  currentStep: "brief",
  status: "draft",
  shareSlug: null,
  allowDownload: false,
  isPublic: false,
  updatedAt: null,
};

function renderWithId(id?: string): void {
  renderWithProviders(
    <Routes>
      <Route path="/tools/ebook-generator" element={<EbookGeneratorPage />} />
      <Route path="/tools/ebook-generator/:id" element={<EbookGeneratorPage />} />
    </Routes>,
    { route: id ? `/tools/ebook-generator/${id}` : "/tools/ebook-generator" },
  );
}

describe("EbookGeneratorPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue(makeAuthState());
    api.listRecentProjects.mockResolvedValue([]);
    api.listKnowledgeBases.mockResolvedValue([]);
  });

  it("shows the landing with a start-new action and empty recent list", async () => {
    renderWithId();
    expect(
      await screen.findByRole("button", { name: /create new ebook/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/no projects yet/i)).toBeInTheDocument();
  });

  it("opens the brief form when starting a new ebook", async () => {
    renderWithId();
    await userEvent.click(await screen.findByRole("button", { name: /create new ebook/i }));
    expect(screen.getByLabelText(/what is your book about/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /continue to titles/i })).toBeInTheDocument();
  });

  it("lists a recent project and can resume it", async () => {
    api.listRecentProjects.mockResolvedValue([
      {
        id: "book-9",
        title: "My Draft",
        bookCoverUrl: null,
        status: "generating",
        chapterCount: 2,
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    ]);
    renderWithId();
    expect(await screen.findByText("My Draft")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /resume/i }));
    expect(navigate).toHaveBeenCalledWith(`${V2_BASE}/tools/ebook-generator/book-9`);
  });

  it("loads a saved project on the :id route", async () => {
    api.loadProject.mockResolvedValue(savedDraft);
    renderWithId("book-1");
    expect(await screen.findByLabelText(/what is your book about/i)).toBeInTheDocument();
    expect(api.loadProject).toHaveBeenCalledWith("book-1");
    expect(screen.getByRole("button", { name: /my projects/i })).toBeInTheDocument();
  });

  it("shows an error with a back action when loading fails", async () => {
    api.loadProject.mockRejectedValue(new Error("boom"));
    renderWithId("book-x");
    expect(await screen.findByText(/something went wrong/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /back to projects/i })).toBeInTheDocument();
  });
});
