/**
 * @file Tests (content-calendar): SchedulingModal — closed state, account
 *   selection, publish-now vs scheduled submit, and close wiring.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SchedulingModal } from "@/v2/features/content-calendar/SchedulingModal";
import type { ConnectedAccount } from "@/v2/features/content-calendar/types";

const account: ConnectedAccount = {
  platform: "instagram",
  accountId: "a1",
  username: "acme",
  isActive: true,
};

function base(overrides: Partial<Parameters<typeof SchedulingModal>[0]> = {}) {
  return {
    isOpen: true,
    day: { caption: "hi there", imageUrl: undefined },
    accounts: [account] as readonly ConnectedAccount[],
    isScheduling: false,
    defaultTime: "2026-03-02T10:00:00.000Z",
    useQueue: false,
    onClose: vi.fn(),
    onSchedule: vi.fn(),
    ...overrides,
  };
}

describe("SchedulingModal", () => {
  it("renders nothing when closed", () => {
    const { container } = render(<SchedulingModal {...base({ isOpen: false })} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders nothing without a day", () => {
    const { container } = render(<SchedulingModal {...base({ day: null })} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("closes on the close button", () => {
    const props = base();
    render(<SchedulingModal {...props} />);
    fireEvent.click(screen.getByLabelText("Close"));
    expect(props.onClose).toHaveBeenCalled();
  });

  it("publishes immediately for selected accounts", () => {
    const props = base();
    render(<SchedulingModal {...props} />);
    fireEvent.click(screen.getByRole("button", { name: /instagram/i }));
    fireEvent.click(screen.getByLabelText(/Publish immediately/i));
    fireEvent.click(screen.getByRole("button", { name: /publish now|schedule post/i }));
    expect(props.onSchedule).toHaveBeenCalledWith(
      expect.objectContaining({
        caption: "hi there",
        platforms: [{ platform: "instagram", accountId: "a1" }],
      }),
    );
  });

  it("shows a prompt when there are no accounts", () => {
    render(<SchedulingModal {...base({ accounts: [] })} />);
    expect(screen.getByText(/Connect a social account first/i)).toBeInTheDocument();
  });

  it("defaults to queue mode and submits the queue slot when useQueue is on", () => {
    const props = base({ useQueue: true });
    render(<SchedulingModal {...props} />);
    // Queue mode: no custom date/time input, a queue notice instead.
    expect(screen.getByText(/next available queue slot/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Date & time/i)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /instagram/i }));
    fireEvent.click(screen.getByRole("button", { name: /^Schedule$/i }));
    expect(props.onSchedule).toHaveBeenCalledWith(
      expect.objectContaining({ scheduledTime: "2026-03-02T10:00:00.000Z", publishNow: false }),
    );
  });

  it("lets the user override the queue with a custom time", () => {
    const props = base({ useQueue: true });
    render(<SchedulingModal {...props} />);
    fireEvent.click(screen.getByLabelText(/Use custom time instead of queue/i));
    expect(screen.getByLabelText(/Date & time/i)).toBeInTheDocument();
  });
});
