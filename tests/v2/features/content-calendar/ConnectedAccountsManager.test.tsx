/**
 * @file Tests (content-calendar): ConnectedAccountsManager — the pre-enable
 *   state, the connected/empty/loading states, and connect/disconnect wiring.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ConnectedAccountsManager } from "@/v2/features/content-calendar/ConnectedAccountsManager";
import type { ConnectedAccount } from "@/v2/features/content-calendar/types";

const account: ConnectedAccount = {
  platform: "instagram",
  accountId: "a1",
  username: "acme",
  isActive: true,
};

function base(overrides: Partial<Parameters<typeof ConnectedAccountsManager>[0]> = {}) {
  return {
    profileId: "pr1",
    accounts: [] as readonly ConnectedAccount[],
    isLoading: false,
    isEnabling: false,
    connectingPlatform: undefined,
    onEnableScheduling: vi.fn(),
    onConnect: vi.fn(),
    onDisconnect: vi.fn(),
    ...overrides,
  };
}

describe("ConnectedAccountsManager", () => {
  it("shows the enable prompt when no profile exists", () => {
    const props = base({ profileId: undefined });
    render(<ConnectedAccountsManager {...props} />);
    fireEvent.click(screen.getByRole("button", { name: /Enable scheduling/i }));
    expect(props.onEnableScheduling).toHaveBeenCalled();
  });

  it("shows an empty state and connects a platform", () => {
    const props = base();
    render(<ConnectedAccountsManager {...props} />);
    expect(screen.getByText(/No accounts connected yet/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "instagram" }));
    expect(props.onConnect).toHaveBeenCalledWith("instagram");
  });

  it("lists connected accounts and disconnects", () => {
    const props = base({ accounts: [account] });
    render(<ConnectedAccountsManager {...props} />);
    fireEvent.click(screen.getByLabelText("Disconnect instagram"));
    expect(props.onDisconnect).toHaveBeenCalledWith("a1");
  });

  it("shows a loading state", () => {
    render(<ConnectedAccountsManager {...base({ isLoading: true })} />);
    expect(screen.getByText(/Loading accounts/i)).toBeInTheDocument();
  });
});
