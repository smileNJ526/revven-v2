/**
 * @file Tests (overview): recent-work list — items, fallbacks, empty state.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderWithProviders } from "@tests/v2/utils";
import { RecentWorkList } from "@/v2/features/overview/RecentWorkList";

describe("RecentWorkList", () => {
  it("renders prompt titles, categories, and the view-all link into v1", () => {
    renderWithProviders(
      <RecentWorkList
        prompts={[
          {
            id: "p1",
            title: "Launch email",
            category: "Marketing",
            created_at: "2026-07-01T00:00:00Z",
          },
        ]}
      />,
    );

    expect(screen.getByText("Launch email")).toBeInTheDocument();
    expect(screen.getByText("Marketing")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /view all/i })).toHaveAttribute(
      "href",
      "/my-prompts",
    );
  });

  it("falls back to 'Untitled prompt' when the title is null", () => {
    renderWithProviders(
      <RecentWorkList
        prompts={[{ id: "p2", title: null, category: null, created_at: null }]}
      />,
    );

    expect(screen.getByText("Untitled prompt")).toBeInTheDocument();
  });

  it("shows an empty state pointing at the v1 Prompter when there is no work yet", () => {
    renderWithProviders(<RecentWorkList prompts={[]} />);

    expect(screen.getByText(/haven't saved any prompts yet/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /open the prompter/i })).toHaveAttribute(
      "href",
      "/dashboard",
    );
  });
});
