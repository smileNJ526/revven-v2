/**
 * @file Tests (hooks-on-tap): the brief form — required-field gating + submit.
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
import { HookForm } from "@/v2/features/hooks-on-tap/HookForm";

describe("HookForm", () => {
  it("disables submit until product and audience are provided", async () => {
    render(<HookForm isPending={false} onGenerate={vi.fn()} />);

    const submit = screen.getByRole("button", { name: /generate hooks/i });
    expect(submit).toBeDisabled();

    await userEvent.type(screen.getByLabelText(/product or service/i), "AI assistant");
    expect(submit).toBeDisabled();

    await userEvent.type(screen.getByLabelText(/target audience/i), "founders");
    expect(submit).toBeEnabled();
  });

  it("submits the assembled brief", async () => {
    const onGenerate = vi.fn();
    render(<HookForm isPending={false} onGenerate={onGenerate} />);

    await userEvent.type(screen.getByLabelText(/product or service/i), "AI assistant");
    await userEvent.type(screen.getByLabelText(/target audience/i), "founders");
    await userEvent.type(screen.getByLabelText(/key benefits/i), "Saves time");
    await userEvent.type(screen.getByLabelText(/pain points/i), "Inbox chaos");
    await userEvent.type(screen.getByLabelText(/unique mechanism/i), "Smart triage");
    await userEvent.selectOptions(screen.getByLabelText(/urgency/i), "high");
    await userEvent.click(screen.getByRole("button", { name: /generate hooks/i }));

    expect(onGenerate).toHaveBeenCalledTimes(1);
    expect(onGenerate).toHaveBeenCalledWith({
      product: "AI assistant",
      audience: "founders",
      benefits: "Saves time",
      painPoints: "Inbox chaos",
      uniqueMechanism: "Smart triage",
      urgency: "high",
    });
  });

  it("does not submit when a required field is still missing", async () => {
    const onGenerate = vi.fn();
    render(<HookForm isPending={false} onGenerate={onGenerate} />);

    // Enter in a field submits the form; the guard must block it.
    await userEvent.type(screen.getByLabelText(/product or service/i), "AI assistant{enter}");
    expect(onGenerate).not.toHaveBeenCalled();
  });

  it("shows a pending label and blocks submit while generating", () => {
    render(<HookForm isPending onGenerate={vi.fn()} />);
    expect(screen.getByRole("button", { name: /generating/i })).toBeDisabled();
  });
});
