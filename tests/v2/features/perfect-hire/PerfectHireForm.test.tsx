/**
 * @file Tests (perfect-hire): the brief form — description gating, required
 *   answers, and the assembled submit payload.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component test: nothing is mocked; it renders and is driven as
 * a user would.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PerfectHireForm } from "@/v2/features/perfect-hire/PerfectHireForm";

async function fillValid(): Promise<void> {
  await userEvent.type(
    screen.getByLabelText(/what do you need help with/i),
    "I need help managing my inbox and calendar",
  );
  await userEvent.selectOptions(screen.getByLabelText(/how many hours per week/i), [
    "10-20 hours (part-time)",
  ]);
  await userEvent.selectOptions(screen.getByLabelText(/what experience level/i), [
    "Mid-level (hit the ground running)",
  ]);
  await userEvent.selectOptions(screen.getByLabelText(/what's your monthly budget/i), [
    "$1,000-$2,000/month",
  ]);
  await userEvent.type(screen.getByLabelText(/main outcome/i), "Free up 10 hours a week");
}

describe("PerfectHireForm", () => {
  it("keeps submit disabled until the description and all answers are filled", async () => {
    render(<PerfectHireForm isPending={false} onSubmit={vi.fn()} />);
    const submit = screen.getByRole("button", { name: /generate my perfect hire/i });
    expect(submit).toBeDisabled();

    await userEvent.type(screen.getByLabelText(/what do you need help with/i), "too short");
    expect(submit).toBeDisabled();

    await fillValid();
    expect(submit).toBeEnabled();
  });

  it("submits the assembled brief with edge-shaped keys", async () => {
    const onSubmit = vi.fn();
    render(<PerfectHireForm isPending={false} onSubmit={onSubmit} />);

    await fillValid();
    await userEvent.click(screen.getByRole("button", { name: /generate my perfect hire/i }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith({
      initialDescription: "I need help managing my inbox and calendar",
      hours: "10-20 hours (part-time)",
      experience: "Mid-level (hit the ground running)",
      budget: "$1,000-$2,000/month",
      goal: "Free up 10 hours a week",
    });
  });

  it("seeds the description from an example chip", async () => {
    render(<PerfectHireForm isPending={false} onSubmit={vi.fn()} />);
    await userEvent.click(
      screen.getByRole("button", { name: /drowning in emails and calendar stuff/i }),
    );
    expect(screen.getByLabelText(/what do you need help with/i)).toHaveValue(
      "I'm drowning in emails and calendar stuff",
    );
  });

  it("blocks submit and shows a pending label while generating", () => {
    render(<PerfectHireForm isPending onSubmit={vi.fn()} />);
    expect(screen.getByRole("button", { name: /building your package/i })).toBeDisabled();
  });
});
