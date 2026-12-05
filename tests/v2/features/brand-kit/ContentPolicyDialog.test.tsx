/**
 * @file Tests (brand-kit): the content-policy dialog.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component: mocks nothing.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ContentPolicyDialog } from "@/v2/features/brand-kit/ContentPolicyDialog";

describe("ContentPolicyDialog", () => {
  it("renders nothing when closed", () => {
    const { container } = render(
      <ContentPolicyDialog isOpen={false} explanation="x" onClose={vi.fn()} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("shows the explanation when open", () => {
    render(
      <ContentPolicyDialog isOpen explanation="Includes a real celebrity." onClose={vi.fn()} />,
    );
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(screen.getByText("Includes a real celebrity.")).toBeInTheDocument();
  });

  it("falls back to a default message when the explanation is empty", () => {
    render(<ContentPolicyDialog isOpen explanation="" onClose={vi.fn()} />);
    expect(screen.getByText(/declined to generate this content/i)).toBeInTheDocument();
  });

  it("calls onClose from the acknowledge button", async () => {
    const onClose = vi.fn();
    render(<ContentPolicyDialog isOpen explanation="x" onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: /i understand/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
