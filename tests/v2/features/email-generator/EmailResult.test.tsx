/**
 * @file Tests (email-generator): the result panel — loading, empty, drafts, and
 *   the regenerate/refine/copy actions.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component test: nothing is mocked — the panel renders and is
 * driven as a user would; callbacks are spies.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { GeneratedEmail } from "@/v2/features/email-generator/api";
import { EmailResult } from "@/v2/features/email-generator/EmailResult";

const emails: readonly GeneratedEmail[] = [
  { subject: "Save time today", preview: "A quick note", body: "Body copy", ps: "P.S. hi", variant: "AIDA" },
];

function renderResult(overrides: Partial<Parameters<typeof EmailResult>[0]> = {}) {
  return render(
    <EmailResult
      isGenerating={false}
      isRefining={false}
      emails={emails}
      onRegenerate={vi.fn()}
      onRefine={vi.fn()}
      onCopy={vi.fn()}
      {...overrides}
    />,
  );
}

describe("EmailResult", () => {
  it("shows a loading placeholder while generating", () => {
    renderResult({ isGenerating: true, emails: [] });
    expect(screen.getByTestId("email-loading")).toBeInTheDocument();
  });

  it("shows an empty placeholder before any generation", () => {
    renderResult({ emails: [] });
    expect(screen.getByText(/your generated emails will appear here/i)).toBeInTheDocument();
  });

  it("renders each generated email", () => {
    renderResult();
    expect(screen.getByText("Save time today")).toBeInTheDocument();
    expect(screen.getByText("Body copy")).toBeInTheDocument();
    expect(screen.getByText(/p\.s\. hi/i)).toBeInTheDocument();
  });

  it("calls onRegenerate", async () => {
    const onRegenerate = vi.fn();
    renderResult({ onRegenerate });
    await userEvent.click(screen.getByRole("button", { name: /regenerate/i }));
    expect(onRegenerate).toHaveBeenCalledTimes(1);
  });

  it("calls onCopy with the email", async () => {
    const onCopy = vi.fn();
    renderResult({ onCopy });
    await userEvent.click(screen.getByRole("button", { name: /^copy$/i }));
    expect(onCopy).toHaveBeenCalledWith(emails[0]);
  });

  it("refines an email with the entered instruction", async () => {
    const onRefine = vi.fn();
    renderResult({ onRefine });

    await userEvent.click(screen.getByRole("button", { name: /^refine$/i }));
    await userEvent.type(screen.getByLabelText(/refinement for email 1/i), "make it shorter");
    await userEvent.click(screen.getByRole("button", { name: /^apply$/i }));

    expect(onRefine).toHaveBeenCalledWith(0, "make it shorter");
  });
});
