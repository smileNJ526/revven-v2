/**
 * @file Tests: notification panel — variants, content, dismissal.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Notification, type NotificationVariant } from "@/v2/templates/notification/Notification";

describe("Notification", () => {
  it("renders title and description", () => {
    render(
      <Notification
        variant="success"
        title="Successfully saved!"
        description="Anyone with a link can now view this file."
        onDismiss={vi.fn()}
      />,
    );

    expect(screen.getByText("Successfully saved!")).toBeInTheDocument();
    expect(screen.getByText(/anyone with a link/i)).toBeInTheDocument();
  });

  it("omits the description line when not provided", () => {
    const { container } = render(
      <Notification variant="info" title="Heads up" onDismiss={vi.fn()} />,
    );

    expect(screen.getByText("Heads up")).toBeInTheDocument();
    expect(container.querySelectorAll("p")).toHaveLength(1);
  });

  it.each(["success", "info", "warning", "danger"] as NotificationVariant[])(
    "stamps the %s variant on the panel",
    (variant) => {
      const { container } = render(
        <Notification variant={variant} title="t" onDismiss={vi.fn()} />,
      );
      expect(container.querySelector(`[data-variant="${variant}"]`)).not.toBeNull();
    },
  );

  it("calls onDismiss from the close button", async () => {
    const onDismiss = vi.fn();
    render(<Notification variant="warning" title="Careful" onDismiss={onDismiss} />);

    await userEvent.click(screen.getByRole("button", { name: /close/i }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
