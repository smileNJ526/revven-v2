/**
 * @file Tests (email-generator): the project form — required-field gating,
 *   trigger toggles, and the assembled submit payload.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component test: nothing is mocked — the form renders and is
 * driven as a user would.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { EmailForm } from "@/v2/features/email-generator/EmailForm";

async function fillRequired(): Promise<void> {
  await userEvent.type(screen.getByLabelText(/project name/i), "Q3 Launch");
  await userEvent.type(screen.getByLabelText(/business name/i), "Acme");
  await userEvent.type(screen.getByLabelText(/product \/ service/i), "CRM");
  await userEvent.type(screen.getByLabelText(/target audience/i), "founders");
  await userEvent.type(screen.getByLabelText(/main benefit/i), "save time");
  await userEvent.type(screen.getByLabelText(/pain points/i), "manual work");
  await userEvent.type(screen.getByLabelText(/unique value/i), "faster");
  await userEvent.type(screen.getByLabelText(/call to action/i), "Book a demo");
}

describe("EmailForm", () => {
  it("disables submit until every required field is filled", async () => {
    render(
      <EmailForm
        isPending={false}
        initialValue={null}
        brandVoices={[]}
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    const submit = screen.getByRole("button", { name: /save project/i });
    expect(submit).toBeDisabled();

    await fillRequired();
    expect(submit).toBeEnabled();
  });

  it("submits the assembled brief", async () => {
    const onSubmit = vi.fn();
    render(
      <EmailForm
        isPending={false}
        initialValue={null}
        brandVoices={[]}
        onSubmit={onSubmit}
        onCancel={vi.fn()}
      />,
    );

    await fillRequired();
    await userEvent.click(screen.getByRole("button", { name: /save project/i }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        projectName: "Q3 Launch",
        businessName: "Acme",
        productService: "CRM",
        emailType: "cold_outreach",
        framework: "auto",
        tone: "Professional",
      }),
    );
  });

  it("toggles a psychological trigger into the payload", async () => {
    const onSubmit = vi.fn();
    render(
      <EmailForm
        isPending={false}
        initialValue={null}
        brandVoices={[]}
        onSubmit={onSubmit}
        onCancel={vi.fn()}
      />,
    );

    await fillRequired();
    await userEvent.click(screen.getByRole("button", { name: /^scarcity$/i }));
    await userEvent.click(screen.getByRole("button", { name: /save project/i }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ triggers: ["scarcity"] }),
    );
  });

  it("shows a brand-voice select only when voices are available", () => {
    const { rerender } = render(
      <EmailForm
        isPending={false}
        initialValue={null}
        brandVoices={[]}
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(screen.queryByLabelText(/brand voice/i)).not.toBeInTheDocument();

    rerender(
      <EmailForm
        isPending={false}
        initialValue={null}
        brandVoices={[{ id: "bv1", name: "Casual" }]}
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(screen.getByLabelText(/brand voice/i)).toBeInTheDocument();
  });

  it("calls onCancel when cancel is clicked", async () => {
    const onCancel = vi.fn();
    render(
      <EmailForm
        isPending={false}
        initialValue={null}
        brandVoices={[]}
        onSubmit={vi.fn()}
        onCancel={onCancel}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: /cancel/i }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("blocks submit and shows a pending label while saving", () => {
    render(
      <EmailForm
        isPending
        initialValue={null}
        brandVoices={[]}
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: /saving/i })).toBeDisabled();
  });
});
