/**
 * @file Tests (T5): profile summary card — pure render contract.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational components mock nothing: props in, DOM out.
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { makeProfile } from "@tests/v2/utils";
import { ProfileSummaryCard } from "@/v2/features/profile/ProfileSummaryCard";

describe("ProfileSummaryCard", () => {
  it("shows the display name when present", () => {
    render(<ProfileSummaryCard profile={makeProfile({ display_name: "Ada Lovelace" })} />);
    expect(screen.getByText("Ada Lovelace")).toBeInTheDocument();
  });

  it("falls back to the email when display_name is null", () => {
    render(
      <ProfileSummaryCard
        profile={makeProfile({ display_name: null, email: "fallback@example.com" })}
      />,
    );
    // Email appears as the title AND as the subtitle line.
    expect(screen.getAllByText("fallback@example.com").length).toBeGreaterThanOrEqual(1);
  });

  it("renders an em dash when created_at is null", () => {
    render(<ProfileSummaryCard profile={makeProfile({ created_at: null })} />);
    expect(screen.getByText(/member since/i)).toHaveTextContent("—");
  });

  it("renders the avatar image only when avatar_url exists", () => {
    const { rerender } = render(
      <ProfileSummaryCard profile={makeProfile({ avatar_url: "https://cdn.example.com/a.png" })} />,
    );
    expect(screen.getByRole("img")).toHaveAttribute("src", "https://cdn.example.com/a.png");

    rerender(<ProfileSummaryCard profile={makeProfile({ avatar_url: null })} />);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });
});
