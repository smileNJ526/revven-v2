/**
 * @file Tests (competitor-intelligence): the offers panel — loading/error/empty
 *   states and active/historical rendering with insights.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component test: nothing is mocked.
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ApiError } from "@/v2/api/errors";
import type { Offer } from "@/v2/features/competitor-intelligence/api";
import { OffersPanel } from "@/v2/features/competitor-intelligence/OffersPanel";

function makeOffer(overrides: Partial<Offer> = {}): Offer {
  return {
    bonuses: null,
    competitor_id: "c1",
    created_at: "2026-01-01T00:00:00.000Z",
    first_seen_date: "2026-01-01T00:00:00.000Z",
    guarantee: null,
    id: "o1",
    is_active: true,
    last_seen_date: "2026-02-01T00:00:00.000Z",
    offer_name: "Pro Plan",
    offer_type: "subscription",
    payment_options: null,
    price: 49,
    times_promoted: 5,
    urgency_deadline: null,
    urgency_type: null,
    ...overrides,
  };
}

describe("OffersPanel", () => {
  it("renders a loading state", () => {
    render(<OffersPanel offers={[]} isLoading isError={false} error={null} />);
    expect(screen.getByTestId("offers-loading")).toBeInTheDocument();
  });

  it("renders an error state", () => {
    render(
      <OffersPanel offers={[]} isLoading={false} isError error={new ApiError("Boom.", "x")} />,
    );
    expect(screen.getByText(/boom/i)).toBeInTheDocument();
  });

  it("renders an empty state", () => {
    render(<OffersPanel offers={[]} isLoading={false} isError={false} error={null} />);
    expect(screen.getByText(/no offers tracked yet/i)).toBeInTheDocument();
  });

  it("renders active offers, historical offers, and insights", () => {
    const offers: Offer[] = [
      makeOffer({
        id: "o1",
        offer_name: "Pro Plan",
        price: 49,
        times_promoted: 8,
        bonuses: ["Bonus guide", "Cheat sheet"],
        payment_options: ["one-time", "3-pay"],
        guarantee: "30-day money back",
      }),
      makeOffer({ id: "o2", offer_name: "Legacy Plan", is_active: false, price: 19 }),
    ];
    render(<OffersPanel offers={offers} isLoading={false} isError={false} error={null} />);
    expect(screen.getByText("Pro Plan")).toBeInTheDocument();
    expect(screen.getByText("$49.00")).toBeInTheDocument();
    expect(screen.getByText("Bonus guide")).toBeInTheDocument();
    expect(screen.getByText("30-day money back")).toBeInTheDocument();
    expect(screen.getByText("Legacy Plan")).toBeInTheDocument();
    expect(screen.getByText(/average active offer price/i)).toBeInTheDocument();
    expect(screen.getByText(/most promoted: pro plan/i)).toBeInTheDocument();
  });
});
