/**
 * @file Shell tests (T1): routing, layout chrome, auth gating, v2 NotFound.
 * @layer test
 *
 * Allowed imports: @/v2/* (same layer or below), @/shared/*, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down from the shell: the auth facade and the page
 * components — routing/guard behavior is exercised for real. Routes are built
 * from {@link V2_BASE} so the suite follows the mount wherever it lives.
 */
import { screen } from "@testing-library/react";
import { Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeAuthState, renderWithProviders, type AuthStateFixture } from "@tests/v2/utils";
import { V2_BASE } from "@/v2/routes";
import V2App from "@/v2/V2App";

const mockUseAuth = vi.hoisted(() => vi.fn<() => AuthStateFixture>());

vi.mock("@/shared/auth", () => ({
  useAuth: mockUseAuth,
}));

vi.mock("@/v2/pages/HomePage", () => ({
  HomePage: () => <div>home-page-stub</div>,
}));

/** Mounts V2App exactly as v1's App.tsx does, plus a stub v1 landing route. */
function renderShell(route: string): ReturnType<typeof renderWithProviders> {
  return renderWithProviders(
    <Routes>
      <Route path={`${V2_BASE}/*`} element={<V2App />} />
      <Route path="/" element={<div>v1-landing-stub</div>} />
    </Routes>,
    { route },
  );
}

describe("V2App shell", () => {
  beforeEach(() => {
    mockUseAuth.mockReturnValue(makeAuthState());
  });

  it("renders the scoped layout and the home page for a signed-in user", () => {
    const { container } = renderShell(V2_BASE);
    expect(container.querySelector(".v2-root")).not.toBeNull();
    // Wordmark lives in the sidebar (drawer duplicates it when open)
    expect(screen.getAllByText("Revven v2").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole("link", { name: /home/i })).toHaveAttribute("href", V2_BASE);
    expect(screen.getByRole("button", { name: /open sidebar/i })).toBeInTheDocument();
    expect(screen.getByText("home-page-stub")).toBeInTheDocument();
  });

  it("renders the v2 NotFound page echoing the missed path", () => {
    renderShell(`${V2_BASE}/bogus`);
    expect(screen.getByText(/page not found/i)).toBeInTheDocument();
    expect(screen.getByText(`${V2_BASE}/bogus`)).toBeInTheDocument();
  });

  it("shows the auth spinner while the session is loading", () => {
    mockUseAuth.mockReturnValue(makeAuthState({ user: null, loading: true }));
    renderShell(V2_BASE);
    expect(screen.getByTestId("v2-auth-loading")).toBeInTheDocument();
    expect(screen.queryByText("home-page-stub")).not.toBeInTheDocument();
  });

  it("redirects signed-out users to the v1 landing route", () => {
    mockUseAuth.mockReturnValue(makeAuthState({ user: null }));
    renderShell(V2_BASE);
    expect(screen.getByText("v1-landing-stub")).toBeInTheDocument();
    expect(screen.queryByText("home-page-stub")).not.toBeInTheDocument();
  });
});
