/**
 * @file Tests: Landing Page Studio page — wizard flow, resume-by-URL, auto-save,
 *   and the manage (pages/leads) views.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks one layer down: the feature SERVICE (`./api`) and `notify`. The hooks,
 * React Query, router search params, and presentational components all run for
 * real. Resume is exercised via the `?project=` search param on the route.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@tests/v2/utils";
import { LandingPageStudioPage } from "@/v2/pages/LandingPageStudioPage";
import type {
  FormSubmission,
  GeneratedCopy,
  LandingPageProject,
} from "@/v2/features/landing-page-studio/api";

const AUTOSAVE_MS = 3000;

const notify = vi.hoisted(() => ({
  success: vi.fn(),
  danger: vi.fn(),
  info: vi.fn(),
  warning: vi.fn(),
}));
vi.mock("@/v2/components/notifications/notify", () => ({ notify }));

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

const COPY: GeneratedCopy = {
  hero: { headline: "Grow Faster", subheadline: "All-in-one", ctaText: "Start" },
  benefits: { headline: "Benefits", items: [{ title: "Fast", description: "Very fast" }] },
  socialProof: { headline: "Proof", testimonials: [{ quote: "Great", name: "Sam", title: "CEO" }] },
  features: { headline: "Features", items: [{ title: "API", description: "Rich API" }] },
  faq: { headline: "FAQ", items: [{ question: "How?", answer: "Easily" }] },
  finalCta: { headline: "Ready?", urgencyText: "Today only", ctaText: "Sign up" },
};

function makeProject(overrides: Partial<LandingPageProject> = {}): LandingPageProject {
  return {
    id: "proj-1",
    businessName: "Acme Consulting",
    industry: "Consulting",
    landingPageGoal: "Lead Generation",
    targetAudience: "SMB owners",
    mainOffer: "Free audit",
    websiteUrl: undefined,
    logoUrl: undefined,
    templateId: "apex",
    brandColors: { primary: "#111111", secondary: "#f59e0b" },
    fontStyle: "Modern Sans",
    layoutDensity: "Balanced",
    ctaButtonStyle: "rounded",
    generatedCopy: undefined,
    status: "draft",
    isPublished: false,
    slug: null,
    publicUrl: null,
    pageViews: 0,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
    ...overrides,
  };
}

function makeSubmission(overrides: Partial<FormSubmission> = {}): FormSubmission {
  return {
    id: "s1",
    email: "lead@example.com",
    firstName: "Lee",
    lastName: "Roy",
    phone: null,
    company: "Globex",
    leadMagnetSent: false,
    createdAt: "2026-07-20T00:00:00.000Z",
    landingPageName: "Acme",
    leadMagnetTitle: "Guide",
    ...overrides,
  };
}

function renderPage(route = "/tools/landing-page-studio"): void {
  renderWithProviders(<LandingPageStudioPage />, { route });
}

async function fillBusinessInfo(): Promise<void> {
  await userEvent.type(screen.getByLabelText(/business name/i), "Acme Co");
  await userEvent.selectOptions(screen.getByLabelText(/industry/i), "Consulting");
  await userEvent.selectOptions(screen.getByLabelText(/landing page goal/i), "Lead Generation");
  await userEvent.type(screen.getByLabelText(/target audience/i), "SMB owners");
  await userEvent.type(screen.getByLabelText(/main offer/i), "Free audit");
}

beforeEach(() => {
  vi.clearAllMocks();
  api.listProjects.mockResolvedValue([]);
  api.listSubmissions.mockResolvedValue([]);
  api.getProject.mockResolvedValue(makeProject({ id: "unmatched" }));
  api.saveDraft.mockResolvedValue(makeProject());
  api.generateCopy.mockResolvedValue(COPY);
  api.publishProject.mockResolvedValue({ slug: "acme", publicUrl: "https://pages/acme" });
  api.unpublishProject.mockResolvedValue(undefined);
  api.deleteProject.mockResolvedValue(undefined);
  api.uploadLogo.mockResolvedValue("https://cdn/logo.png");
  api.resendLeadMagnet.mockResolvedValue(undefined);
});

describe("LandingPageStudioPage — wizard", () => {
  it("renders the header and step-one business form", async () => {
    renderPage();
    expect(
      await screen.findByRole("heading", { name: /landing page studio/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/business name/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^continue$/i })).toBeDisabled();
  });

  it("runs the full create → generate → publish flow", async () => {
    api.saveDraft.mockResolvedValue(makeProject({ id: "new-1" }));
    api.getProject.mockResolvedValue(makeProject({ id: "new-1" }));
    renderPage();

    await fillBusinessInfo();
    await userEvent.click(screen.getByRole("button", { name: /^continue$/i }));

    expect(screen.getByText(/use template colors/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /generate copy with ai/i }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /continue to export/i })).toBeEnabled();
    });
    await userEvent.click(screen.getByRole("button", { name: /continue to export/i }));

    expect(
      screen.getByRole("heading", { name: /publish your landing page/i }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /publish now/i }));

    await waitFor(() => {
      expect(api.publishProject).toHaveBeenCalledWith("new-1");
    });
    expect(notify.success).toHaveBeenCalledWith(
      "Landing page published!",
      expect.objectContaining({ description: "https://pages/acme" }),
    );
  });

  it("auto-saves a new draft after the debounce window", async () => {
    api.saveDraft.mockResolvedValue(makeProject({ id: "auto-1" }));
    api.getProject.mockResolvedValue(makeProject({ id: "auto-1" }));
    renderPage();

    await userEvent.type(screen.getByLabelText(/business name/i), "Acme");
    await waitFor(
      () => {
        expect(api.saveDraft).toHaveBeenCalledWith(
          null,
          expect.objectContaining({ businessName: "Acme" }),
        );
      },
      { timeout: AUTOSAVE_MS + 2000 },
    );
    expect(await screen.findByText(/all changes saved/i)).toBeInTheDocument();
  }, 10000);

  it("customizes the template and brand, steps back, and flushes on tab switch", async () => {
    renderPage();
    await fillBusinessInfo();
    await userEvent.click(screen.getByRole("button", { name: /^continue$/i }));

    const [velocity] = screen.getAllByRole("button", { name: /velocity/i });
    if (velocity === undefined) {
      throw new Error("Expected a template button");
    }
    await userEvent.click(velocity);
    const templateColors = screen.getByRole("switch");
    await userEvent.click(templateColors);
    await userEvent.click(templateColors);

    await userEvent.click(screen.getByRole("button", { name: /^back$/i }));
    expect(screen.getByLabelText(/business name/i)).toHaveValue("Acme Co");

    await userEvent.click(screen.getByRole("tab", { name: /my landing pages/i }));
    await waitFor(() => {
      expect(api.saveDraft).toHaveBeenCalled();
    });
  });
});

describe("LandingPageStudioPage — manage views", () => {
  it("opens a saved project into the wizard and can start over", async () => {
    api.listProjects.mockResolvedValue([
      makeProject({ id: "p1", businessName: "Existing Co" }),
    ]);
    api.getProject.mockResolvedValue(makeProject({ id: "p1", businessName: "Existing Co" }));
    renderPage();

    await userEvent.click(screen.getByRole("tab", { name: /my landing pages/i }));
    expect(await screen.findByText("Existing Co")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /open existing co/i }));
    // Hydrated into the wizard on step 2; jump back to step 1 to see the value.
    await userEvent.click(screen.getByRole("button", { name: /business info/i }));
    expect(screen.getByDisplayValue("Existing Co")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /start new/i }));
    expect(screen.getByLabelText(/business name/i)).toHaveValue("");
  });

  it("deletes a saved project", async () => {
    api.listProjects.mockResolvedValue([makeProject({ id: "p1", businessName: "Doomed Co" })]);
    renderPage();
    await userEvent.click(screen.getByRole("tab", { name: /my landing pages/i }));
    await userEvent.click(await screen.findByRole("button", { name: /delete doomed co/i }));
    await waitFor(() => {
      expect(api.deleteProject).toHaveBeenCalledWith("p1");
    });
    expect(notify.success).toHaveBeenCalledWith("Landing page deleted");
  });

  it("shows a retry action when projects fail to load", async () => {
    api.listProjects.mockRejectedValue(new Error("down"));
    renderPage();
    await userEvent.click(screen.getByRole("tab", { name: /my landing pages/i }));
    expect(await screen.findByText(/something went wrong/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /retry/i })).toBeInTheDocument();
  });

  it("lists leads and resends a lead magnet", async () => {
    api.listSubmissions.mockResolvedValue([makeSubmission({ id: "s1" })]);
    renderPage();

    await userEvent.click(screen.getByRole("tab", { name: /my landing pages/i }));
    await userEvent.click(screen.getByRole("tab", { name: /form submissions/i }));
    expect(await screen.findByText("lead@example.com")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /resend/i }));
    await waitFor(() => {
      expect(api.resendLeadMagnet).toHaveBeenCalledWith(
        expect.objectContaining({ submissionId: "s1", email: "lead@example.com" }),
      );
    });
    expect(notify.success).toHaveBeenCalledWith(
      "Lead magnet resent",
      expect.objectContaining({ description: "lead@example.com" }),
    );
  });

  it("shows a retry action when leads fail to load", async () => {
    api.listSubmissions.mockRejectedValue(new Error("down"));
    renderPage();
    await userEvent.click(screen.getByRole("tab", { name: /my landing pages/i }));
    await userEvent.click(screen.getByRole("tab", { name: /form submissions/i }));
    expect(await screen.findByText(/something went wrong/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /retry/i })).toBeInTheDocument();
  });
});

describe("LandingPageStudioPage — published project", () => {
  it("republishes, copies the URL, and unpublishes from the export step", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    const published = makeProject({
      id: "pub-1",
      businessName: "Live Co",
      isPublished: true,
      slug: "live-co",
      publicUrl: "https://pages/live-co",
      generatedCopy: COPY,
      pageViews: 5,
    });
    api.listProjects.mockResolvedValue([published]);
    api.getProject.mockResolvedValue(published);
    renderPage("/tools/landing-page-studio?project=pub-1");

    await userEvent.click(await screen.findByRole("button", { name: /continue to export/i }));
    expect(
      screen.getByRole("heading", { name: /your landing page is live/i }),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /^copy$/i }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith("https://pages/live-co");
    });

    await userEvent.click(screen.getByRole("button", { name: /republish/i }));
    await waitFor(() => {
      expect(api.publishProject).toHaveBeenCalledWith("pub-1");
    });

    await userEvent.click(screen.getByRole("button", { name: /unpublish/i }));
    await waitFor(() => {
      expect(api.unpublishProject).toHaveBeenCalledWith("pub-1");
    });
  });
});

describe("LandingPageStudioPage — resume by URL", () => {
  it("hydrates the wizard from the ?project= param", async () => {
    api.getProject.mockResolvedValue(makeProject({ id: "book-1", businessName: "Resumed Co" }));
    renderPage("/tools/landing-page-studio?project=book-1");

    expect(await screen.findByText(/use template colors/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /business info/i }));
    expect(screen.getByDisplayValue("Resumed Co")).toBeInTheDocument();
    expect(api.getProject).toHaveBeenCalledWith("book-1");
  });
});
