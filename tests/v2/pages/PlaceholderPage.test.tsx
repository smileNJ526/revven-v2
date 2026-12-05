/**
 * @file Tests: placeholder page for not-yet-migrated screens.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderWithProviders } from "@tests/v2/utils";
import { PlaceholderPage } from "@/v2/pages/PlaceholderPage";

describe("PlaceholderPage", () => {
  it("renders the screen title and the not-migrated note", () => {
    renderWithProviders(<PlaceholderPage title="Chat" v1Path="/chat" />);

    expect(screen.getByRole("heading", { name: "Chat" })).toBeInTheDocument();
    expect(screen.getByText(/hasn't been migrated/i)).toBeInTheDocument();
  });

  it("links to the v1 screen so the feature stays reachable", () => {
    renderWithProviders(<PlaceholderPage title="Creator" v1Path="/creator" />);

    expect(screen.getByRole("link", { name: /open creator in the current app/i })).toHaveAttribute(
      "href",
      "/creator",
    );
  });
});
