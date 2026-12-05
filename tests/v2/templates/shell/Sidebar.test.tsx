/**
 * @file Tests: v2 sidebar — registry-driven nav, mobile drawer (Headless Dialog).
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@tests/v2/utils";
import { v2Path, v2Routes } from "@/v2/routes";
import { Sidebar } from "@/v2/templates/shell/Sidebar";

describe("Sidebar", () => {
  it("renders the wordmark, badge, and every registered route in the static sidebar", () => {
    renderWithProviders(<Sidebar open={false} onClose={vi.fn()} />);

    expect(screen.getByText("Revven v2")).toBeInTheDocument();
    expect(screen.getByText("preview scaffold")).toBeInTheDocument();
    for (const route of v2Routes.filter((r) => r.hideFromNav !== true)) {
      expect(screen.getByRole("link", { name: route.label })).toHaveAttribute(
        "href",
        v2Path(route.path),
      );
    }
    // Settings is reachable from the profile menu, not the sidebar
    expect(screen.queryByRole("link", { name: "Settings" })).not.toBeInTheDocument();
    // The v1 app nav must be fully represented
    for (const label of [
      "Chat",
      "Prompter",
      "Creator",
      "Tools",
      "Tools Guide",
      "Library",
      "Revven Community",
    ]) {
      expect(screen.getByRole("link", { name: label })).toBeInTheDocument();
    }
  });

  it("keeps the mobile drawer unmounted while closed", () => {
    renderWithProviders(<Sidebar open={false} onClose={vi.fn()} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("closes the mobile drawer from its close button", async () => {
    const onClose = vi.fn();
    renderWithProviders(<Sidebar open onClose={onClose} />);

    const drawer = within(screen.getByRole("dialog"));
    await userEvent.click(drawer.getByRole("button", { name: /close sidebar/i }));
    expect(onClose).toHaveBeenCalled();
  });

  it("closes the mobile drawer after navigating", async () => {
    const onClose = vi.fn();
    renderWithProviders(<Sidebar open onClose={onClose} />);

    const drawer = within(screen.getByRole("dialog"));
    await userEvent.click(drawer.getByRole("link", { name: /home/i }));
    expect(onClose).toHaveBeenCalled();
  });
});
