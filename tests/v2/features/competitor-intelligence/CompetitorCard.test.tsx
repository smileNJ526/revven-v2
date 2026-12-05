/**
 * @file Tests (competitor-intelligence): the CompetitorCard summary tile.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component test: rendered inside a router for the profile Link.
 */
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { CompetitorCard } from "@/v2/features/competitor-intelligence/CompetitorCard";
import { competitorIntelligencePaths } from "@/v2/features/competitor-intelligence/paths";
import { makeCompetitor } from "./fixtures";

function renderCard(competitor = makeCompetitor()): void {
  render(
    <MemoryRouter>
      <CompetitorCard competitor={competitor} />
    </MemoryRouter>,
  );
}

describe("CompetitorCard", () => {
  it("renders name, industry, website, emails, cadence, and monitoring email", () => {
    renderCard();
    expect(screen.getByText("Acme Co")).toBeInTheDocument();
    expect(screen.getByText("SaaS")).toBeInTheDocument();
    expect(screen.getByText("https://acme.example")).toBeInTheDocument();
    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.getByText(/Tuesday · 9:00 AM/)).toBeInTheDocument();
    expect(screen.getByText("acme-abc123@kareorkers.resend.app")).toBeInTheDocument();
  });

  it("links to the competitor profile", () => {
    const competitor = makeCompetitor({ id: "xyz" });
    renderCard(competitor);
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", competitorIntelligencePaths.competitor("xyz"));
  });

  it("omits optional fields when empty", () => {
    renderCard(
      makeCompetitor({
        industry: null,
        website: "",
        most_common_send_day: null,
        most_common_send_time: null,
        total_emails: null,
      }),
    );
    expect(screen.queryByText("SaaS")).not.toBeInTheDocument();
    expect(screen.queryByText("https://acme.example")).not.toBeInTheDocument();
    // Falls back to 0 emails.
    expect(screen.getByText("0")).toBeInTheDocument();
  });

  it("shows a single-part cadence when only the day is known", () => {
    renderCard(makeCompetitor({ most_common_send_time: null }));
    expect(screen.getByText("Tuesday")).toBeInTheDocument();
  });
});
