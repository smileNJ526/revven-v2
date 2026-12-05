/**
 * @file Tests: Perfect Hire saved page — loading/error/empty/success list, view
 *   navigation to results/:id, and delete.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks one layer down: the auth facade + the SERVICE (perfect-hire api) +
 * react-router's useNavigate. The hooks, React Query, and the presentational
 * list all run for real.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { V2_BASE } from "@/v2/api/basePath";
import { ApiError } from "@/v2/api/errors";
import type { HirePosting } from "@/v2/features/perfect-hire/api";
import { renderWithProviders, makeAuthState } from "@tests/v2/utils";
import { PerfectHireSavedPage } from "@/v2/pages/PerfectHireSavedPage";

const navigate = vi.hoisted(() => vi.fn());
vi.mock("react-router", async () => {
  const actual = await vi.importActual<typeof import("react-router")>("react-router");
  return { ...actual, useNavigate: () => navigate };
});

const auth = vi.hoisted(() => ({ useAuth: vi.fn() }));
vi.mock("@/shared/auth", () => ({ useAuth: auth.useAuth }));

const api = vi.hoisted(() => ({
  generateHirePosting: vi.fn(),
  fetchHirePosting: vi.fn(),
  listHirePostings: vi.fn(),
  deleteHirePosting: vi.fn(),
}));
vi.mock("@/v2/features/perfect-hire/api", () => api);

vi.mock("@/v2/components/notifications/notify", () => ({
  notify: { success: vi.fn(), danger: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

const posting: HirePosting = {
  id: "hp1",
  createdAt: "2026-01-01T00:00:00.000Z",
  initialDescription: "I need help managing my social media accounts every single day.",
  budgetRange: "$1,000-$2,000/month",
  content: {
    jobPosting: "Role: Social Media Manager",
    whereToPost: "LinkedIn",
    sourcingStrategy: "Referrals",
    screeningProcess: "Portfolio",
    interviewScript: "Q1",
    testProject: "Task",
    onboarding: "Setup",
    quickReference: "Summary",
  },
};

describe("PerfectHireSavedPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.useAuth.mockReturnValue(makeAuthState());
  });

  it("shows a loading state while the list loads", () => {
    api.listHirePostings.mockReturnValue(new Promise<readonly HirePosting[]>(() => undefined));
    renderWithProviders(<PerfectHireSavedPage />);
    expect(screen.getByTestId("saved-loading")).toBeInTheDocument();
  });

  it("renders the saved packages", async () => {
    api.listHirePostings.mockResolvedValue([posting]);
    renderWithProviders(<PerfectHireSavedPage />);
    expect(await screen.findByText(/social media manager/i)).toBeInTheDocument();
    expect(api.listHirePostings).toHaveBeenCalledWith("test-user-id");
  });

  it("shows the empty state when there are no packages", async () => {
    api.listHirePostings.mockResolvedValue([]);
    renderWithProviders(<PerfectHireSavedPage />);
    expect(await screen.findByText(/no saved packages yet/i)).toBeInTheDocument();
  });

  it("shows an error with retry when the list fails", async () => {
    api.listHirePostings.mockRejectedValue(new ApiError("boom"));
    renderWithProviders(<PerfectHireSavedPage />);
    expect(await screen.findByText(/boom/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /retry/i })).toBeInTheDocument();
  });

  it("navigates to the results/:id absolute path when viewing", async () => {
    api.listHirePostings.mockResolvedValue([posting]);
    renderWithProviders(<PerfectHireSavedPage />);
    await screen.findByText(/social media manager/i);

    await userEvent.click(screen.getByRole("button", { name: /view package/i }));
    expect(navigate).toHaveBeenCalledWith(`${V2_BASE}/tools/perfect-hire/results/hp1`);
  });

  it("deletes a package", async () => {
    api.listHirePostings.mockResolvedValue([posting]);
    api.deleteHirePosting.mockResolvedValue(undefined);
    renderWithProviders(<PerfectHireSavedPage />);
    await screen.findByText(/social media manager/i);

    await userEvent.click(screen.getByRole("button", { name: /^delete/i }));
    await waitFor(() => {
      expect(api.deleteHirePosting).toHaveBeenCalledWith("hp1");
    });
  });
});
