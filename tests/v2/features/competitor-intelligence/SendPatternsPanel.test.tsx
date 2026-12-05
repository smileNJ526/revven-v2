/**
 * @file Tests (competitor-intelligence): the send-patterns panel — empty state
 *   with a calculate action, and the summary state with recalculate.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component test: nothing is mocked; callbacks are spies.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SendPatternsPanel } from "@/v2/features/competitor-intelligence/SendPatternsPanel";

describe("SendPatternsPanel", () => {
  it("shows the empty state and fires calculate", async () => {
    const onRecalculate = vi.fn();
    render(
      <SendPatternsPanel
        avgEmailsPerWeek={0}
        mostCommonDay={null}
        mostCommonTime={null}
        totalEmails={0}
        isRecalculating={false}
        onRecalculate={onRecalculate}
      />,
    );
    expect(screen.getByText(/no pattern data yet/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /calculate patterns/i }));
    expect(onRecalculate).toHaveBeenCalledTimes(1);
  });

  it("renders the summary and fires recalculate", async () => {
    const onRecalculate = vi.fn();
    render(
      <SendPatternsPanel
        avgEmailsPerWeek={3.5}
        mostCommonDay="Tuesday"
        mostCommonTime="09:00:00"
        totalEmails={14}
        isRecalculating={false}
        onRecalculate={onRecalculate}
      />,
    );
    expect(screen.getByText("3.5")).toBeInTheDocument();
    expect(screen.getByText("Tuesday")).toBeInTheDocument();
    expect(screen.getByText("09:00")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /recalculate patterns/i }));
    expect(onRecalculate).toHaveBeenCalledTimes(1);
  });
});
