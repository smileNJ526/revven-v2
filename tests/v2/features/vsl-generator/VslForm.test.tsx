/**
 * @file Tests (vsl-generator): the brief form — name gating, advanced fields,
 *   and the assembled submit payload.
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
import { VslForm } from "@/v2/features/vsl-generator/VslForm";

describe("VslForm", () => {
  it("disables submit until project and product names are filled", async () => {
    render(<VslForm isPending={false} onSubmit={vi.fn()} />);

    const submit = screen.getByRole("button", { name: /save project/i });
    expect(submit).toBeDisabled();

    await userEvent.type(screen.getByLabelText(/project name/i), "My VSL");
    expect(submit).toBeDisabled();

    await userEvent.type(screen.getByLabelText(/product name/i), "Widget");
    expect(submit).toBeEnabled();
  });

  it("submits the assembled draft with defaults", async () => {
    const onSubmit = vi.fn();
    render(<VslForm isPending={false} onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText(/project name/i), "My VSL");
    await userEvent.type(screen.getByLabelText(/product name/i), "Widget");
    await userEvent.click(screen.getByRole("button", { name: /save project/i }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        projectName: "My VSL",
        productName: "Widget",
        mode: "simple",
        vslLength: "12-15 min",
        tone: "Professional",
        guarantee: "30 Days",
        energyLevel: 7,
      }),
    );
  });

  it("reveals advanced fields when mode is advanced", async () => {
    render(<VslForm isPending={false} onSubmit={vi.fn()} />);

    expect(screen.queryByLabelText(/dream outcome/i)).not.toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText(/^mode$/i), "advanced");
    expect(screen.getByLabelText(/dream outcome/i)).toBeInTheDocument();
  });

  it("pre-fills from an initial draft for editing", () => {
    render(
      <VslForm
        isPending={false}
        onSubmit={vi.fn()}
        initialDraft={{
          projectName: "Edit Me",
          mode: "simple",
          productName: "Gadget",
          whatItDoes: "",
          monthlyPrice: null,
          annualPrice: null,
          targetAudience: "",
          mainBenefit: "",
          uniqueMechanism: "",
          mainProblem: "",
          whatTheyTried: "",
          dreamOutcome: "",
          vslLength: "12-15 min",
          tone: "Professional",
          energyLevel: 7,
          guarantee: "30 Days",
        }}
      />,
    );
    expect(screen.getByLabelText(/project name/i)).toHaveValue("Edit Me");
    expect(screen.getByLabelText(/product name/i)).toHaveValue("Gadget");
  });

  it("calls onCancel when the cancel button is clicked", async () => {
    const onCancel = vi.fn();
    render(<VslForm isPending={false} onSubmit={vi.fn()} onCancel={onCancel} />);
    await userEvent.click(screen.getByRole("button", { name: /cancel/i }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("blocks submit and shows a pending label while saving", () => {
    render(<VslForm isPending onSubmit={vi.fn()} />);
    expect(screen.getByRole("button", { name: /saving project/i })).toBeDisabled();
  });
});
