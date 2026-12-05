/**
 * @file Tests: Competitor management page — list/search/add/edit/delete + board.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks the auth facade, notifications, and the feature HOOKS one layer down.
 * The page's list/search/dialog/delete lifecycle and the presentational
 * children (form dialog, leaderboard) run for real.
 */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import { competitorIntelligencePaths } from "@/v2/features/competitor-intelligence/paths";
import { CompetitorsListPage } from "@/v2/pages/CompetitorsListPage";
import { makeAuthState, renderWithProviders } from "@tests/v2/utils";
import { makeCompetitor } from "@tests/v2/features/competitor-intelligence/fixtures";

vi.mock("@/shared/auth", () => ({ useAuth: () => makeAuthState() }));

const notify = vi.hoisted(() => ({
  success: vi.fn(),
  danger: vi.fn(),
  info: vi.fn(),
  warning: vi.fn(),
}));
vi.mock("@/v2/components/notifications/notify", () => ({ notify }));

const hooks = vi.hoisted(() => ({
  competitors: {
    data: undefined as unknown,
    isPending: true,
    isError: false,
    error: null as unknown,
    refetch: vi.fn(),
  },
  deleteMutate: vi.fn(),
  deletePending: false,
  createMutate: vi.fn(),
  updateMutate: vi.fn(),
}));

vi.mock("@/v2/features/competitor-intelligence/useCompetitorIntelligence", () => ({
  useCompetitors: () => hooks.competitors,
  useDeleteCompetitor: () => ({
    mutate: hooks.deleteMutate,
    isPending: hooks.deletePending,
  }),
  useCreateCompetitor: () => ({
    mutate: hooks.createMutate,
    reset: vi.fn(),
    isPending: false,
    isError: false,
    error: null,
  }),
  useUpdateCompetitor: () => ({
    mutate: hooks.updateMutate,
    reset: vi.fn(),
    isPending: false,
    isError: false,
    error: null,
  }),
}));

function renderPage(): void {
  renderWithProviders(<CompetitorsListPage />, {
    route: competitorIntelligencePaths.competitors(),
  });
}

function withData(competitors = [makeCompetitor()]): void {
  hooks.competitors = {
    data: competitors,
    isPending: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  };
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
  hooks.deletePending = false;
});

describe("CompetitorsListPage", () => {
  it("shows a loading state", () => {
    renderPage();
    expect(screen.getByTestId("ci-competitors-loading")).toBeInTheDocument();
  });

  it("surfaces a real error with retry", () => {
    hooks.competitors = {
      data: undefined,
      isPending: false,
      isError: true,
      error: new ApiError("Boom.", "db_error"),
      refetch: vi.fn(),
    };
    renderPage();
    expect(screen.getByText(/boom\./i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /retry/i })).toBeInTheDocument();
  });

  it("shows an empty state with an add CTA", () => {
    withData([]);
    renderPage();
    expect(screen.getByText(/track your first competitor/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /add your first competitor/i }),
    ).toBeInTheDocument();
  });

  it("lists competitors with their monitoring email", () => {
    withData([makeCompetitor({ name: "Acme Co" })]);
    renderPage();
    // Name appears in both the list and the leaderboard.
    expect(screen.getAllByText("Acme Co").length).toBeGreaterThan(0);
    expect(screen.getByText("acme-abc123@kareorkers.resend.app")).toBeInTheDocument();
  });

  it("filters by name via the search field", async () => {
    withData([
      makeCompetitor({ id: "a", name: "Alpha", industry: "SaaS" }),
      makeCompetitor({ id: "b", name: "Beta", industry: "Retail" }),
    ]);
    renderPage();

    await userEvent.type(screen.getByRole("searchbox", { name: /search competitors/i }), "beta");
    const list = screen.getByTestId("ci-competitor-list");
    // The list is filtered to Beta only (the leaderboard still shows all).
    expect(within(list).queryByText("Alpha")).not.toBeInTheDocument();
    expect(within(list).getByText("Beta")).toBeInTheDocument();
  });

  it("shows a no-match state and clears the search", async () => {
    withData([makeCompetitor({ id: "a", name: "Alpha" })]);
    renderPage();

    await userEvent.type(screen.getByRole("searchbox", { name: /search competitors/i }), "zzz");
    expect(screen.getByText(/no competitors match/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /clear search/i }));
    expect(within(screen.getByTestId("ci-competitor-list")).getByText("Alpha")).toBeInTheDocument();
  });

  it("opens the add dialog", async () => {
    withData([makeCompetitor()]);
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: /add competitor/i }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText(/add new competitor/i)).toBeInTheDocument();
  });

  it("opens the edit dialog prefilled", async () => {
    withData([makeCompetitor({ name: "Acme Co" })]);
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: /edit acme co/i }));
    expect(screen.getByLabelText(/competitor name/i)).toHaveValue("Acme Co");
  });

  it("confirms then deletes a competitor", async () => {
    hooks.deleteMutate.mockImplementation(
      (_id: string, options: { onSuccess: () => void }) => {
        options.onSuccess();
      },
    );
    withData([makeCompetitor({ id: "c1", name: "Acme Co" })]);
    renderPage();

    await userEvent.click(screen.getByRole("button", { name: /delete acme co/i }));
    const dialog = screen.getByRole("alertdialog");
    await userEvent.click(within(dialog).getByRole("button", { name: /^delete$/i }));

    expect(hooks.deleteMutate).toHaveBeenCalledWith("c1", expect.anything());
    expect(notify.success).toHaveBeenCalled();
  });

  it("renders the leaderboard below the list", () => {
    withData([makeCompetitor()]);
    renderPage();
    expect(screen.getByText(/competitor leaderboard/i)).toBeInTheDocument();
  });
});
