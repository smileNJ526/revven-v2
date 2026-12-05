/**
 * @file Tests: stats row template — names, values, optional change deltas.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatsRow } from "@/v2/templates/dashboard/StatsRow";

describe("StatsRow", () => {
  it("renders every stat name and value", () => {
    render(
      <StatsRow
        stats={[
          { name: "Saved prompts", value: "12" },
          { name: "Images created", value: "7", change: "+3", changeType: "positive" },
        ]}
      />,
    );

    expect(screen.getByText("Saved prompts")).toBeInTheDocument();
    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.getByText("Images created")).toBeInTheDocument();
    expect(screen.getByText("+3")).toBeInTheDocument();
  });

  it("omits the change delta when not provided", () => {
    const { container } = render(<StatsRow stats={[{ name: "Videos", value: "0" }]} />);

    expect(screen.getByText("Videos")).toBeInTheDocument();
    // one dt + one value dd, no change dd
    expect(container.querySelectorAll("dd")).toHaveLength(1);
  });
});
