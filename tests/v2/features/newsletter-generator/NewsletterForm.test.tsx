/**
 * @file Tests (newsletter-generator): the project form — required-field gating
 *   and the assembled submit payload.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component test: mocks nothing; the form renders and is driven
 * as a user would.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { NewsletterForm } from "@/v2/features/newsletter-generator/NewsletterForm";

describe("NewsletterForm", () => {
  it("disables submit until all required fields are filled", async () => {
    render(
      <NewsletterForm
        isPending={false}
        initialValue={null}
        knowledgeBases={[]}
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    const submit = screen.getByRole("button", { name: /save project/i });
    expect(submit).toBeDisabled();

    await userEvent.type(screen.getByLabelText(/project name/i), "P");
    await userEvent.type(screen.getByLabelText(/newsletter name/i), "N");
    await userEvent.type(screen.getByLabelText(/industry/i), "fintech");
    expect(submit).toBeDisabled();

    await userEvent.type(screen.getByLabelText(/target audience/i), "founders");
    expect(submit).toBeEnabled();
  });

  it("submits the assembled brief with defaults", async () => {
    const onSubmit = vi.fn();
    render(
      <NewsletterForm
        isPending={false}
        initialValue={null}
        knowledgeBases={[]}
        onSubmit={onSubmit}
        onCancel={vi.fn()}
      />,
    );

    await userEvent.type(screen.getByLabelText(/project name/i), "P");
    await userEvent.type(screen.getByLabelText(/newsletter name/i), "N");
    await userEvent.type(screen.getByLabelText(/industry/i), "fintech");
    await userEvent.type(screen.getByLabelText(/target audience/i), "founders");
    await userEvent.click(screen.getByRole("button", { name: /save project/i }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        projectName: "P",
        newsletterName: "N",
        industry: "fintech",
        targetAudience: "founders",
        tone: "Professional",
        defaultDateRange: "Last Week",
      }),
    );
  });

  it("renders knowledge-base options and includes the choice", async () => {
    const onSubmit = vi.fn();
    render(
      <NewsletterForm
        isPending={false}
        initialValue={null}
        knowledgeBases={[{ id: "kb1", name: "Docs" }]}
        onSubmit={onSubmit}
        onCancel={vi.fn()}
      />,
    );

    await userEvent.type(screen.getByLabelText(/project name/i), "P");
    await userEvent.type(screen.getByLabelText(/newsletter name/i), "N");
    await userEvent.type(screen.getByLabelText(/industry/i), "fintech");
    await userEvent.type(screen.getByLabelText(/target audience/i), "founders");
    await userEvent.selectOptions(screen.getByLabelText(/knowledge base/i), "kb1");
    await userEvent.click(screen.getByRole("button", { name: /save project/i }));

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ kbId: "kb1" }));
  });

  it("prefills fields from initialValue when editing", () => {
    render(
      <NewsletterForm
        isPending={false}
        initialValue={{
          projectName: "Existing",
          newsletterName: "Brief",
          industry: "ai",
          targetAudience: "devs",
          tone: "Witty",
          defaultArticles: 3,
          defaultDateRange: "Today",
        }}
        knowledgeBases={[]}
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    expect(screen.getByLabelText(/project name/i)).toHaveValue("Existing");
    expect(screen.getByLabelText(/tone/i)).toHaveValue("Witty");
  });

  it("calls onCancel when cancel is clicked", async () => {
    const onCancel = vi.fn();
    render(
      <NewsletterForm
        isPending={false}
        initialValue={null}
        knowledgeBases={[]}
        onSubmit={vi.fn()}
        onCancel={onCancel}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: /cancel/i }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("shows a pending label while saving", () => {
    render(
      <NewsletterForm
        isPending
        initialValue={null}
        knowledgeBases={[]}
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: /saving/i })).toBeDisabled();
  });
});
