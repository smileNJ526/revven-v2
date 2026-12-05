/**
 * @file Tests: work-distribution donut — legend labels, center total, empty state.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Asserts the HTML anatomy (legend, center total, empty state) — the SVG plot
 * itself is recharts' concern and needs a real layout engine to render.
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { WorkDistributionDonut } from "@/v2/components/charts/WorkDistributionDonut";

const slices = [
  { name: "Saved prompts", value: 12 },
  { name: "Images created", value: 7 },
  { name: "Videos created", value: 2 },
  { name: "Content calendars", value: 4 },
];

describe("WorkDistributionDonut", () => {
  it("renders a value-labeled legend entry per slice (contrast-WARN relief)", () => {
    render(<WorkDistributionDonut slices={slices} />);

    expect(screen.getByText("Saved prompts")).toBeInTheDocument();
    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.getByText("Images created")).toBeInTheDocument();
    expect(screen.getByText("7")).toBeInTheDocument();
  });

  it("shows the total in the donut center", () => {
    render(<WorkDistributionDonut slices={slices} />);

    expect(screen.getByText("25")).toBeInTheDocument();
    expect(screen.getByText(/total works/i)).toBeInTheDocument();
  });

  it("shows an empty state instead of a zero-slice donut", () => {
    render(
      <WorkDistributionDonut
        slices={[
          { name: "Saved prompts", value: 0 },
          { name: "Images created", value: 0 },
        ]}
      />,
    );

    expect(screen.getByText(/nothing to chart yet/i)).toBeInTheDocument();
  });
});
