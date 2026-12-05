/**
 * @file Tests (hooks-on-tap): the results list + click-to-copy behavior.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks the notify component (a side-effecting sibling) and stubs the clipboard;
 * everything else renders for real.
 */
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Hook } from "@/v2/features/hooks-on-tap/api";
import { HookResults } from "@/v2/features/hooks-on-tap/HookResults";

const notifySuccess = vi.hoisted(() => vi.fn());
const notifyDanger = vi.hoisted(() => vi.fn());

vi.mock("@/v2/components/notifications/notify", () => ({
  notify: { success: notifySuccess, danger: notifyDanger, info: vi.fn(), warning: vi.fn() },
}));

const hooks: Hook[] = [
  { text: "Stop drowning in email", type: "Pain", score: 9, ctrPotential: 12, explanation: "Speaks to overload." },
  { text: "Reply in seconds", type: "Benefit", score: 8, ctrPotential: 10, explanation: "Highlights speed." },
];

function stubClipboard(writeText: () => Promise<void>): void {
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
}

describe("HookResults", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders each hook with its metadata", () => {
    render(<HookResults hooks={hooks} />);
    expect(screen.getByText("Stop drowning in email")).toBeInTheDocument();
    expect(screen.getByText("Reply in seconds")).toBeInTheDocument();
    expect(screen.getByText("Pain")).toBeInTheDocument();
    expect(screen.getByText(/12% CTR potential/i)).toBeInTheDocument();
    expect(screen.getByText(/score 9\/10/i)).toBeInTheDocument();
  });

  it("copies a hook and confirms with a toast + copied state", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    stubClipboard(writeText);

    render(<HookResults hooks={hooks} />);
    await userEvent.click(screen.getByRole("button", { name: /stop drowning in email/i }));

    // writeText is invoked synchronously inside the click handler; the toast and
    // "Copied" state land a microtask later, so await the DOM change first.
    expect(writeText).toHaveBeenCalledWith("Stop drowning in email");
    expect(await screen.findByText("Copied")).toBeInTheDocument();
    expect(notifySuccess).toHaveBeenCalled();
  });

  it("notifies when the clipboard write fails", async () => {
    stubClipboard(vi.fn(() => Promise.reject(new Error("denied"))));

    render(<HookResults hooks={hooks} />);
    await userEvent.click(screen.getByRole("button", { name: /reply in seconds/i }));

    await waitFor(() => {
      expect(notifyDanger).toHaveBeenCalled();
    });
  });
});
