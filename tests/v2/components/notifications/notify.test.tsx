/**
 * @file Tests: notify API — routes variants through sonner's toast.custom.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks one layer down: sonner (the globally-mounted toaster owns lifecycle,
 * stacking, and animation; notify only supplies the panel).
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { notify } from "@/v2/components/notifications/notify";

const sonnerMocks = vi.hoisted(() => ({
  custom: vi.fn<(renderToast: (id: string | number) => ReactElement, opts?: unknown) => string>(
    () => "toast-1",
  ),
  dismiss: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { custom: sonnerMocks.custom, dismiss: sonnerMocks.dismiss },
}));

/** Renders the panel notify handed to sonner, as sonner itself would. */
function renderHandedPanel(): void {
  const renderToast = sonnerMocks.custom.mock.calls[0]?.[0];
  if (!renderToast) throw new Error("toast.custom was not called");
  render(renderToast("toast-1"));
}

describe("notify", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows a success notification with title, description, and duration", () => {
    notify.success("Successfully saved!", {
      description: "Anyone with a link can now view this file.",
      duration: 5000,
    });

    expect(sonnerMocks.custom).toHaveBeenCalledTimes(1);
    expect(sonnerMocks.custom.mock.calls[0]?.[1]).toEqual({ duration: 5000 });

    renderHandedPanel();
    expect(screen.getByText("Successfully saved!")).toBeInTheDocument();
    expect(document.querySelector('[data-variant="success"]')).not.toBeNull();
  });

  it("maps each helper to its variant", () => {
    notify.danger("Something broke");
    renderHandedPanel();
    expect(document.querySelector('[data-variant="danger"]')).not.toBeNull();
  });

  it("dismisses its own toast id from the close button", async () => {
    notify.warning("Careful");
    renderHandedPanel();

    await userEvent.click(screen.getByRole("button", { name: /close/i }));
    expect(sonnerMocks.dismiss).toHaveBeenCalledWith("toast-1");
  });
});
