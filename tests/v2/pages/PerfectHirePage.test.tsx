/**
 * @file Tests: Perfect Hire page — search success/error/retry orchestration and
 *   the results/:id param load path (loading/success/error).
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks one layer down: the SERVICE (perfect-hire api) + react-router's
 * useNavigate. The hooks, React Query, and the presentational form/result all
 * run for real. The `:id` route param is supplied via the MemoryRouter route.
 */
import { Route, Routes } from "react-router";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { V2_BASE } from "@/v2/api/basePath";
import { ApiError } from "@/v2/api/errors";
import type { HirePosting, PerfectHireResult } from "@/v2/features/perfect-hire/api";
import { renderWithProviders } from "@tests/v2/utils";
import { PerfectHirePage } from "@/v2/pages/PerfectHirePage";

const navigate = vi.hoisted(() => vi.fn());
vi.mock("react-router", async () => {
  const actual = await vi.importActual<typeof import("react-router")>("react-router");
  return { ...actual, useNavigate: () => navigate };
});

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

const generated: PerfectHireResult = { postingId: "hp1" };

const posting: HirePosting = {
  id: "hp1",
  createdAt: "2026-01-01T00:00:00.000Z",
  initialDescription: "I need help with my inbox",
  budgetRange: "$1,000-$2,000/month",
  content: {
    jobPosting: "Role: Assistant",
    whereToPost: "LinkedIn",
    sourcingStrategy: "Referrals",
    screeningProcess: "Portfolio",
    interviewScript: "Q1",
    testProject: "Task",
    onboarding: "Setup",
    quickReference: "Summary",
  },
};

async function fillAndSubmit(): Promise<void> {
  await userEvent.type(
    screen.getByLabelText(/what do you need help with/i),
    "I need help managing my inbox",
  );
  await userEvent.selectOptions(screen.getByLabelText(/how many hours per week/i), [
    "10-20 hours (part-time)",
  ]);
  await userEvent.selectOptions(screen.getByLabelText(/what experience level/i), [
    "Mid-level (hit the ground running)",
  ]);
  await userEvent.selectOptions(screen.getByLabelText(/what's your monthly budget/i), [
    "$1,000-$2,000/month",
  ]);
  await userEvent.type(screen.getByLabelText(/main outcome/i), "Free up 10 hours a week");
  await userEvent.click(screen.getByRole("button", { name: /generate my perfect hire/i }));
}

/** Renders the page under a route that supplies the optional :id param. */
function renderWithId(id?: string): void {
  renderWithProviders(
    <Routes>
      <Route path="/tools/perfect-hire" element={<PerfectHirePage />} />
      <Route path="/tools/perfect-hire/results/:id" element={<PerfectHirePage />} />
    </Routes>,
    { route: id ? `/tools/perfect-hire/results/${id}` : "/tools/perfect-hire" },
  );
}

describe("PerfectHirePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows the brief form on the search route", () => {
    renderWithId();
    expect(screen.getByRole("button", { name: /generate my perfect hire/i })).toBeInTheDocument();
  });

  it("navigates to the results route after a successful generation", async () => {
    api.generateHirePosting.mockResolvedValue(generated);
    renderWithId();

    await fillAndSubmit();

    await waitFor(() => {
      expect(navigate).toHaveBeenCalledWith(`${V2_BASE}/tools/perfect-hire/results/hp1`);
    });
    expect(api.generateHirePosting).toHaveBeenCalledWith(
      expect.objectContaining({ initialDescription: "I need help managing my inbox" }),
    );
  });

  it("surfaces a generation error and retries on demand", async () => {
    api.generateHirePosting.mockRejectedValue(
      new ApiError("We're experiencing high demand.", "generate_hire_posting_error"),
    );
    renderWithId();

    await fillAndSubmit();

    expect(await screen.findByText(/high demand/i)).toBeInTheDocument();
    expect(api.generateHirePosting).toHaveBeenCalledTimes(1);

    api.generateHirePosting.mockResolvedValue(generated);
    await userEvent.click(screen.getByRole("button", { name: /retry/i }));

    await waitFor(() => {
      expect(api.generateHirePosting).toHaveBeenCalledTimes(2);
    });
  });

  it("loads and renders a saved posting on the results/:id route", async () => {
    api.fetchHirePosting.mockResolvedValue(posting);
    renderWithId("hp1");

    expect(await screen.findByRole("heading", { name: /job posting/i })).toBeInTheDocument();
    expect(api.fetchHirePosting).toHaveBeenCalledWith("hp1");
    expect(screen.getByText("Role: Assistant")).toBeInTheDocument();
  });

  it("shows a loading state while a saved posting loads", async () => {
    let resolve: (value: HirePosting) => void = () => undefined;
    api.fetchHirePosting.mockReturnValue(
      new Promise<HirePosting>((res) => {
        resolve = res;
      }),
    );
    renderWithId("hp1");

    expect(await screen.findByTestId("perfect-hire-loading")).toBeInTheDocument();
    resolve(posting);
    expect(await screen.findByRole("heading", { name: /job posting/i })).toBeInTheDocument();
  });

  it("shows an error with retry when a saved posting fails to load", async () => {
    api.fetchHirePosting.mockRejectedValue(new ApiError("Hire posting was not found.", "not_found"));
    renderWithId("hp1");

    expect(await screen.findByText(/not found/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /retry/i })).toBeInTheDocument();
  });
});
