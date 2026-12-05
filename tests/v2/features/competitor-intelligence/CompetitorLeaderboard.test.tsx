/**
 * @file Tests (competitor-intelligence): the leaderboard ranking + metric tabs.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component test: rendered inside a router for the row Links.
 */
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { CompetitorLeaderboard } from "@/v2/features/competitor-intelligence/CompetitorLeaderboard";
import { makeCompetitor } from "./fixtures";

function renderBoard(competitors = [makeCompetitor()]): void {
  render(
    <MemoryRouter>
      <CompetitorLeaderboard competitors={competitors} />
    </MemoryRouter>,
  );
}

function rowAt(index: number): HTMLElement {
  const items = screen.getAllByRole("listitem");
  const item = items[index];
  if (item === undefined) {
    throw new Error(`No leaderboard row at index ${String(index)}`);
  }
  return item;
}

describe("CompetitorLeaderboard", () => {
  it("shows an empty state when there are no competitors", () => {
    renderBoard([]);
    expect(screen.getByText(/no competitor data yet/i)).toBeInTheDocument();
  });

  it("ranks competitors by total emails, highest first", () => {
    renderBoard([
      makeCompetitor({ id: "a", name: "Low", total_emails: 3 }),
      makeCompetitor({ id: "b", name: "High", total_emails: 30 }),
    ]);
    expect(within(rowAt(0)).getByText("High")).toBeInTheDocument();
    expect(within(rowAt(1)).getByText("Low")).toBeInTheDocument();
  });

  it("re-ranks when switching to the emails/week metric", async () => {
    renderBoard([
      makeCompetitor({ id: "a", name: "Alpha", total_emails: 30, avg_emails_per_week: 1 }),
      makeCompetitor({ id: "b", name: "Beta", total_emails: 3, avg_emails_per_week: 9 }),
    ]);

    // By total emails Alpha leads.
    expect(within(rowAt(0)).getByText("Alpha")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("tab", { name: /emails \/ week/i }));

    expect(within(rowAt(0)).getByText("Beta")).toBeInTheDocument();
  });

  it("renders a progress bar per competitor", () => {
    renderBoard([
      makeCompetitor({ id: "a", name: "Alpha", total_emails: 10 }),
      makeCompetitor({ id: "b", name: "Beta", total_emails: 5 }),
    ]);
    expect(screen.getAllByRole("progressbar")).toHaveLength(2);
  });
});
