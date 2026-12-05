/**
 * @file Tests: settings page — appearance (theme) + account sections.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks one layer down: the auth facade, the profile service, and next-themes.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import type { ProfileSummary } from "@/v2/features/profile/api";
import {
  makeAuthState,
  makeProfile,
  makeUser,
  renderWithProviders,
  type AuthStateFixture,
} from "@tests/v2/utils";
import { SettingsPage } from "@/v2/pages/SettingsPage";

const mockUseAuth = vi.hoisted(() => vi.fn<() => AuthStateFixture>());
const mockFetchProfileSummary = vi.hoisted(() =>
  vi.fn<(userId: string) => Promise<ProfileSummary | null>>(),
);
const themeState = vi.hoisted(() => ({
  theme: "light" as string | undefined,
  setTheme: vi.fn(),
}));

vi.mock("@/shared/auth", () => ({
  useAuth: mockUseAuth,
}));

vi.mock("@/v2/features/profile/api", () => ({
  fetchProfileSummary: mockFetchProfileSummary,
}));

vi.mock("next-themes", () => ({
  useTheme: () => ({ theme: themeState.theme, setTheme: themeState.setTheme }),
}));

describe("SettingsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    themeState.theme = "light";
    mockUseAuth.mockReturnValue(makeAuthState({ user: makeUser({ id: "user-1" }) }));
    mockFetchProfileSummary.mockResolvedValue(makeProfile());
  });

  it("renders the appearance section with light/dark/system options", () => {
    renderWithProviders(<SettingsPage />);

    expect(screen.getByRole("heading", { name: "Settings" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Appearance" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /light/i })).toBeChecked();
    expect(screen.getByRole("radio", { name: /dark/i })).not.toBeChecked();
    expect(screen.getByRole("radio", { name: /system/i })).toBeInTheDocument();
  });

  it("switches the shared theme from the selector", async () => {
    renderWithProviders(<SettingsPage />);

    await userEvent.click(screen.getByRole("radio", { name: /dark/i }));
    expect(themeState.setTheme).toHaveBeenCalledWith("dark");
  });

  it("shows the account section with the loaded profile", async () => {
    mockFetchProfileSummary.mockResolvedValue(makeProfile({ display_name: "Ada Lovelace" }));
    renderWithProviders(<SettingsPage />);

    expect(screen.getByRole("heading", { name: "Account" })).toBeInTheDocument();
    expect(await screen.findByText("Ada Lovelace")).toBeInTheDocument();
  });

  it("shows the profile error state and retries on demand", async () => {
    mockFetchProfileSummary.mockRejectedValue(new ApiError("permission denied", "42501"));
    renderWithProviders(<SettingsPage />);

    expect(await screen.findByText(/permission denied/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /retry/i }));
    await waitFor(() => {
      expect(mockFetchProfileSummary).toHaveBeenCalledTimes(2);
    });
  });

  it("shows an empty account state when no profile row exists", async () => {
    mockFetchProfileSummary.mockResolvedValue(null);
    renderWithProviders(<SettingsPage />);

    expect(await screen.findByText(/no profile found/i)).toBeInTheDocument();
  });
});
