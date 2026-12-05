/**
 * @file Tests: Competitor Intelligence dashboard — loading/error/empty/data.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks the auth facade and the feature HOOKS one layer down; the page's
 * lifecycle and the presentational cards/stats run for real.
 */
import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import { competitorIntelligencePaths } from "@/v2/features/competitor-intelligence/paths";
import { CompetitorIntelligencePage } from "@/v2/pages/CompetitorIntelligencePage";
import { makeAuthState, renderWithProviders } from "@tests/v2/utils";
import { makeCompetitor } from "@tests/v2/features/competitor-intelligence/fixtures";

vi.mock("@/shared/auth", () => ({ useAuth: () => makeAuthState() }));

const hooks = vi.hoisted(() => ({
  competitors: {
    data: undefined as unknown,
    isPending: true,
    isError: false,
    error: null as unknown,
    refetch: vi.fn(),
  },
}));

vi.mock("@/v2/features/competitor-intelligence/useCompetitorIntelligence", () => ({
  useCompetitors: () => hooks.competitors,
}));

function renderPage(): void {
  renderWithProviders(<CompetitorIntelligencePage />, {
    route: competitorIntelligencePaths.dashboard(),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  hooks.competitors = {
    data: undefined,
    isPending: true,
    isError: false,
    error: null,
    refetch: vi.fn(),
  };
});

describe("CompetitorIntelligencePage", () => {
  it("shows a loading state", () => {
    renderPage();
    expect(screen.getByTestId("ci-dashboard-loading")).toBeInTheDocument();
  });

  it("surfaces a real error", () => {
    hooks.competitors = {
      data: undefined,
      isPending: false,
      isError: true,
      error: new ApiError("Could not load competitors.", "db_error"),
      refetch: vi.fn(),
    };
    renderPage();
    expect(screen.getByText(/could not load competitors/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /retry/i })).toBeInTheDocument();
  });

  it("shows an empty state with a CTA to manage competitors", () => {
    hooks.competitors = {
      data: [],
      isPending: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    };
    renderPage();
    expect(screen.getByText(/track your first competitor/i)).toBeInTheDocument();
    const cta = screen.getByRole("link", { name: /add your first competitor/i });
    expect(cta).toHaveAttribute("href", competitorIntelligencePaths.competitors());
  });

  it("renders summary stats and competitor cards", () => {
    hooks.competitors = {
      data: [
        makeCompetitor({ id: "a", name: "Alpha", total_emails: 10, avg_emails_per_week: 2 }),
        makeCompetitor({ id: "b", name: "Beta", total_emails: 20, avg_emails_per_week: 4 }),
      ],
      isPending: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    };
    renderPage();

    // Two competitors tracked, summed emails = 30.
    expect(screen.getByText("Alpha")).toBeInTheDocument();
    expect(screen.getByText("Beta")).toBeInTheDocument();
    expect(screen.getByText("30")).toBeInTheDocument();
    // Header links present.
    expect(screen.getByRole("link", { name: /my emails/i })).toHaveAttribute(
      "href",
      competitorIntelligencePaths.myEmails(),
    );
  });
});
