/**
 * @file Tests: weekly-activity bar chart — accessible table twin + empty state.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ActivityBarChart } from "@/v2/components/charts/ActivityBarChart";

const weeks = [
  { weekStart: "2026-07-06", count: 3 },
  { weekStart: "2026-07-13", count: 5 },
];

describe("ActivityBarChart", () => {
  it("ships a screen-reader table twin of the series", () => {
    render(<ActivityBarChart weeks={weeks} />);

    const table = screen.getByRole("table", { name: /prompts per week/i });
    expect(within(table).getAllByRole("row")).toHaveLength(3); // header + 2 weeks
    expect(within(table).getByText("5")).toBeInTheDocument();
  });

  it("shows an empty state when every week is zero", () => {
    render(
      <ActivityBarChart
        weeks={[
          { weekStart: "2026-07-06", count: 0 },
          { weekStart: "2026-07-13", count: 0 },
        ]}
      />,
    );

    expect(screen.getByText(/no prompts in the last/i)).toBeInTheDocument();
  });
});
