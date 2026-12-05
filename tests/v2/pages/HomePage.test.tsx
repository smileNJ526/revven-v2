/**
 * @file Tests (T6): HomePage — the analytics overview of the user's work.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks one layer down from the page: the auth facade and the SERVICES
 * (profile for the greeting, overview for the analytics) — hooks and React
 * Query run for real.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import type { WorkOverview } from "@/v2/features/overview/api";
import type { ProfileSummary } from "@/v2/features/profile/api";
import {
  makeAuthState,
  makeProfile,
  makeUser,
  renderWithProviders,
  type AuthStateFixture,
} from "@tests/v2/utils";
import { HomePage } from "@/v2/pages/HomePage";

const mockUseAuth = vi.hoisted(() => vi.fn<() => AuthStateFixture>());
const mockFetchProfileSummary = vi.hoisted(() =>
  vi.fn<(userId: string) => Promise<ProfileSummary | null>>(),
);
const mockFetchWorkOverview = vi.hoisted(() =>
  vi.fn<(userId: string) => Promise<WorkOverview>>(),
);

vi.mock("@/shared/auth", () => ({
  useAuth: mockUseAuth,
}));

vi.mock("@/v2/features/profile/api", () => ({
  fetchProfileSummary: mockFetchProfileSummary,
}));

vi.mock("@/v2/features/overview/api", () => ({
  fetchWorkOverview: mockFetchWorkOverview,
}));

const overview: WorkOverview = {
  savedPrompts: 12,
  imagesCreated: 7,
  videosCreated: 2,
  contentCalendars: 4,
  recentPrompts: [
    { id: "p1", title: "Launch email", category: "Marketing", created_at: "2026-07-01T00:00:00Z" },
  ],
  promptsPerWeek: [
    { weekStart: "2026-07-06", count: 3 },
    { weekStart: "2026-07-13", count: 5 },
  ],
};

describe("HomePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue(makeAuthState({ user: makeUser({ id: "user-1" }) }));
    mockFetchProfileSummary.mockResolvedValue(makeProfile({ display_name: "Ada" }));
    mockFetchWorkOverview.mockResolvedValue(overview);
  });

  it("greets the user by display name once the profile loads", async () => {
    renderWithProviders(<HomePage />);

    expect(await screen.findByText(/welcome back, ada/i)).toBeInTheDocument();
  });

  it("shows a loading state while the overview is pending", () => {
    mockFetchWorkOverview.mockReturnValue(new Promise<never>(() => undefined));
    renderWithProviders(<HomePage />);

    expect(screen.getByTestId("overview-loading")).toBeInTheDocument();
  });

  it("renders the work stats and the recent prompts once loaded", async () => {
    renderWithProviders(<HomePage />);

    // Stat names/values appear in BOTH the stat tiles and the donut legend
    // (the visible-label relief the chart palette requires) — assert ≥ 1.
    expect((await screen.findAllByText("Saved prompts")).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("12").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Images created").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("7").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Videos created").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Content calendars").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Launch email")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /view all/i })).toHaveAttribute(
      "href",
      "/my-prompts",
    );
    expect(mockFetchWorkOverview).toHaveBeenCalledWith("user-1");
  });

  it("renders the chart cards once loaded", async () => {
    renderWithProviders(<HomePage />);

    expect(await screen.findByText("Work distribution")).toBeInTheDocument();
    expect(screen.getByText("Prompts per week")).toBeInTheDocument();
    // Donut center total = 12 + 7 + 2 + 4
    expect(screen.getByText("25")).toBeInTheDocument();
    expect(screen.getByText(/total works/i)).toBeInTheDocument();
  });

  it("shows the overview error state and retries on demand", async () => {
    mockFetchWorkOverview.mockRejectedValue(new ApiError("permission denied", "42501"));
    renderWithProviders(<HomePage />);

    expect(await screen.findByText(/permission denied/i)).toBeInTheDocument();
    expect(mockFetchWorkOverview).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole("button", { name: /retry/i }));
    await waitFor(() => {
      expect(mockFetchWorkOverview).toHaveBeenCalledTimes(2);
    });
  });
});
