/**
 * @file Tests (competitor-intelligence): ScoreBadge — value, bar, compact, and
 *   the null-score em-dash fallback.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component test: nothing is mocked.
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ScoreBadge } from "@/v2/features/competitor-intelligence/ScoreBadge";

describe("ScoreBadge", () => {
  it("renders the label, value, and progress bar", () => {
    render(<ScoreBadge label="Subject" score={80} feedback="Nice" />);
    expect(screen.getByText("Subject")).toBeInTheDocument();
    expect(screen.getByText("80/100")).toBeInTheDocument();
    expect(screen.getByText("Nice")).toBeInTheDocument();
    const bar = screen.getByRole("progressbar", { name: "Subject" });
    expect(bar).toHaveAttribute("aria-valuenow", "80");
  });

  it("shows an em dash and no feedback when the score is null", () => {
    render(<ScoreBadge label="CTA" score={null} />);
    expect(screen.getByText("—/100")).toBeInTheDocument();
    const bar = screen.getByRole("progressbar", { name: "CTA" });
    expect(bar).not.toHaveAttribute("aria-valuenow");
  });

  it("renders the compact variant without a bar", () => {
    render(<ScoreBadge label="Overall" score={8} max={10} compact />);
    expect(screen.getByText("Overall")).toBeInTheDocument();
    expect(screen.getByText("8")).toBeInTheDocument();
    expect(screen.getByText("/10")).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });

  it("shows an em dash in the compact variant when null", () => {
    render(<ScoreBadge label="Overall" score={null} max={10} compact />);
    expect(screen.getByText("—")).toBeInTheDocument();
  });
});
