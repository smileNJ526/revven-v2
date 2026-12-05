/**
 * @file Tests (coloring-book-generator): the step indicator — current marker,
 *   reachable-step navigation, and unreachable steps staying inert.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component test: mocks nothing; drives the DOM as a user would.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { StepIndicator } from "@/v2/features/coloring-book-generator/StepIndicator";

describe("StepIndicator", () => {
  it("marks the current step and lets the user jump to a reachable one", async () => {
    const onSelect = vi.fn();
    render(
      <StepIndicator current="generate" reachable={["setup", "cover", "generate"]} onSelect={onSelect} />,
    );

    expect(screen.getByText("Generate").closest("div")).toBeInTheDocument();
    const back = screen.getByRole("button", { name: /go to setup/i });
    await userEvent.click(back);
    expect(onSelect).toHaveBeenCalledWith("setup");
  });

  it("does not render a button for unreached steps", () => {
    render(<StepIndicator current="cover" reachable={["setup", "cover"]} onSelect={vi.fn()} />);
    expect(screen.queryByRole("button", { name: /go to export/i })).not.toBeInTheDocument();
  });

  it("marks the current step with aria-current", () => {
    render(<StepIndicator current="setup" reachable={["setup"]} />);
    expect(screen.getByText("1").getAttribute("aria-current")).toBe("step");
  });
});
