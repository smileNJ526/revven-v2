/**
 * @file Tests (share): copy-to-clipboard button — success, revert, and failure.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks `sonner` (toasts) and stubs `navigator.clipboard`.
 */
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CopyButton } from "@/v2/features/share/CopyButton";

const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast: toastMock }));

function setClipboard(writeText: () => Promise<void>): void {
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("CopyButton", () => {
  it("copies the value and shows the copied state", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    setClipboard(writeText);
    render(<CopyButton value="hello world" />);
    const button = screen.getByRole("button");
    expect(button).toHaveTextContent("Copy");

    fireEvent.click(button);

    expect(await screen.findByText("Copied")).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith("hello world");
    expect(toastMock.success).toHaveBeenCalledWith("Copied to clipboard");
  });

  it("reverts to the idle label after the timeout", async () => {
    vi.useFakeTimers();
    setClipboard(vi.fn(() => Promise.resolve()));
    render(<CopyButton value="x" />);
    fireEvent.click(screen.getByRole("button"));

    await act(async () => {
      await Promise.resolve();
      await vi.advanceTimersByTimeAsync(2000);
    });

    expect(screen.getByRole("button")).toHaveTextContent("Copy");
  });

  it("shows an error toast when copying fails (and honours custom labels)", async () => {
    setClipboard(vi.fn(() => Promise.reject(new Error("denied"))));
    render(<CopyButton value="x" label="Copy script" copiedLabel="Done" />);
    expect(screen.getByRole("button")).toHaveTextContent("Copy script");

    fireEvent.click(screen.getByRole("button"));

    await waitFor(() => {
      expect(toastMock.error).toHaveBeenCalled();
    });
    expect(screen.getByRole("button")).toHaveTextContent("Copy script");
  });
});
