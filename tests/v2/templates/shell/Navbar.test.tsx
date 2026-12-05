/**
 * @file Tests: v2 top navbar — sidebar trigger, theme toggle, profile menu.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks one layer down: the auth facade.
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeAuthState, renderWithProviders, type AuthStateFixture } from "@tests/v2/utils";
import { v2Path } from "@/v2/routes";
import { Navbar } from "@/v2/templates/shell/Navbar";

const mockUseAuth = vi.hoisted(() => vi.fn<() => AuthStateFixture>());

vi.mock("@/shared/auth", () => ({
  useAuth: mockUseAuth,
}));

describe("Navbar", () => {
  beforeEach(() => {
    mockUseAuth.mockReturnValue(makeAuthState());
  });

  it("fires onMenuClick from the sidebar trigger", async () => {
    const onMenuClick = vi.fn();
    renderWithProviders(<Navbar onMenuClick={onMenuClick} />);

    await userEvent.click(screen.getByRole("button", { name: /open sidebar/i }));
    expect(onMenuClick).toHaveBeenCalledTimes(1);
  });

  it("renders the search placeholder and no theme control (theme lives in Settings)", () => {
    renderWithProviders(<Navbar onMenuClick={vi.fn()} />);
    expect(screen.getByRole("searchbox", { name: /search/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /toggle theme/i })).not.toBeInTheDocument();
  });

  it("shows the sectioned profile menu: signed-in header, links, and sign out", async () => {
    const signOut = vi.fn(() => Promise.resolve());
    mockUseAuth.mockReturnValue(makeAuthState({ signOut }));
    renderWithProviders(<Navbar onMenuClick={vi.fn()} />);

    // Email on the trigger itself (single instance while the menu is closed)
    expect(screen.getByText("tester@example.com")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /open user menu/i }));

    // "Signed in as" header repeats the email inside the menu
    expect(await screen.findByText(/signed in as/i)).toBeInTheDocument();
    expect(screen.getAllByText("tester@example.com")).toHaveLength(2);

    // Sectioned items: a real link to the account view + placeholder entries
    expect(screen.getByRole("menuitem", { name: /account settings/i })).toHaveAttribute(
      "href",
      v2Path("settings"),
    );
    expect(screen.getByRole("menuitem", { name: /support/i })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /license/i })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("menuitem", { name: /sign out/i }));
    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it("hides the profile menu when signed out", () => {
    mockUseAuth.mockReturnValue(makeAuthState({ user: null }));
    renderWithProviders(<Navbar onMenuClick={vi.fn()} />);

    expect(screen.queryByText("tester@example.com")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /open user menu/i })).not.toBeInTheDocument();
  });
});
