/**
 * @file Tests (share): the loading + not-found frames.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * These render inside {@link ShareLayout}, which emits `<Helmet>` and `<Link>`;
 * a `HelmetProvider` is added inline and the router comes from renderWithProviders.
 */
import { screen } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { describe, expect, it } from "vitest";
import { ShareLoading, ShareNotFound } from "@/v2/features/share/ShareStates";
import { renderWithProviders } from "@tests/v2/utils";

describe("ShareLoading", () => {
  it("renders an accessible loading state inside the share frame", () => {
    renderWithProviders(
      <HelmetProvider>
        <ShareLoading />
      </HelmetProvider>,
    );
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.getByText("Loading…")).toBeInTheDocument();
  });
});

describe("ShareNotFound", () => {
  it("renders the default not-found copy with a home link", () => {
    renderWithProviders(
      <HelmetProvider>
        <ShareNotFound />
      </HelmetProvider>,
    );
    expect(
      screen.getByRole("heading", { name: "This share link isn’t available" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Explore Revven" })).toHaveAttribute("href", "/");
  });

  it("renders a custom title and description", () => {
    renderWithProviders(
      <HelmetProvider>
        <ShareNotFound title="Prompt not found" description="It's gone." />
      </HelmetProvider>,
    );
    expect(screen.getByRole("heading", { name: "Prompt not found" })).toBeInTheDocument();
    expect(screen.getByText("It's gone.")).toBeInTheDocument();
  });
});
