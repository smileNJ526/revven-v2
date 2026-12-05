/**
 * @file Tests (competitor-intelligence): the funnel panel + flow diagram + pricing
 *   table — loading/error/empty states and analyzed-page rendering.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component tests: nothing is mocked.
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ApiError } from "@/v2/api/errors";
import type { FunnelPage } from "@/v2/features/competitor-intelligence/api";
import { FunnelPanel } from "@/v2/features/competitor-intelligence/FunnelPanel";
import { FunnelFlowDiagram } from "@/v2/features/competitor-intelligence/FunnelFlowDiagram";
import { PricingComparisonTable } from "@/v2/features/competitor-intelligence/PricingComparisonTable";

function makePage(overrides: Partial<FunnelPage> = {}): FunnelPage {
  return {
    analyzed_at: "2026-01-05T00:00:00.000Z",
    competitor_id: "c1",
    conversion_tactics: null,
    created_at: "2026-01-01T00:00:00.000Z",
    cta_buttons: null,
    headline: "Upgrade to Pro",
    html_content: null,
    id: "f1",
    images_found: null,
    offer_details: { main_offer: "Lifetime access" },
    page_structure: null,
    page_title: "Pro Upsell",
    page_type: "upsell",
    page_url: "https://acme.example/upsell",
    price_points: [{ price: "$199", payment_type: "recurring" }],
    scraped_content: null,
    sequence_order: 1,
    subheadline: null,
    updated_at: "2026-01-05T00:00:00.000Z",
    ...overrides,
  };
}

describe("FunnelPanel", () => {
  it("renders a loading state", () => {
    render(<FunnelPanel funnelPages={[]} isLoading isError={false} error={null} />);
    expect(screen.getByTestId("funnel-loading")).toBeInTheDocument();
  });

  it("renders an error state", () => {
    render(
      <FunnelPanel funnelPages={[]} isLoading={false} isError error={new ApiError("Nope.", "x")} />,
    );
    expect(screen.getByText(/nope/i)).toBeInTheDocument();
  });

  it("renders an empty state when there are no analyzed pages", () => {
    render(
      <FunnelPanel
        funnelPages={[makePage({ analyzed_at: null })]}
        isLoading={false}
        isError={false}
        error={null}
      />,
    );
    expect(screen.getByText(/no funnel pages yet/i)).toBeInTheDocument();
  });

  it("renders the flow diagram and pricing table for analyzed pages", () => {
    render(
      <FunnelPanel
        funnelPages={[makePage()]}
        isLoading={false}
        isError={false}
        error={null}
      />,
    );
    expect(screen.getByText(/funnel flow/i)).toBeInTheDocument();
    expect(screen.getByText(/complete offer stack/i)).toBeInTheDocument();
    expect(screen.getAllByText("Pro Upsell").length).toBeGreaterThan(0);
  });
});

describe("FunnelFlowDiagram", () => {
  it("returns null when nothing is analyzed", () => {
    const { container } = render(
      <FunnelFlowDiagram funnelPages={[makePage({ analyzed_at: null })]} />,
    );
    expect(container.firstChild).toBeNull();
  });

  it("renders analyzed pages with prices and offer", () => {
    render(<FunnelFlowDiagram funnelPages={[makePage()]} />);
    expect(screen.getByText("$199 /mo")).toBeInTheDocument();
    expect(screen.getByText("Lifetime access")).toBeInTheDocument();
    expect(screen.getByText("UPSELL")).toBeInTheDocument();
  });
});

describe("PricingComparisonTable", () => {
  it("returns null when nothing is analyzed", () => {
    const { container } = render(
      <PricingComparisonTable funnelPages={[makePage({ analyzed_at: null })]} />,
    );
    expect(container.firstChild).toBeNull();
  });

  it("renders a row per analyzed page", () => {
    render(<PricingComparisonTable funnelPages={[makePage()]} />);
    expect(screen.getByRole("columnheader", { name: /pricing/i })).toBeInTheDocument();
    expect(screen.getByText("$199 /mo")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /view/i })).toHaveAttribute(
      "href",
      "https://acme.example/upsell",
    );
  });

  it("shows fallbacks for missing pricing and offer details", () => {
    render(
      <PricingComparisonTable
        funnelPages={[
          makePage({
            price_points: null,
            offer_details: null,
            page_title: null,
            headline: null,
          }),
        ]}
      />,
    );
    expect(screen.getByText(/no pricing/i)).toBeInTheDocument();
    expect(screen.getByText("Untitled")).toBeInTheDocument();
  });
});

describe("FunnelFlowDiagram fallbacks", () => {
  it("renders a page with no prices, no offer, and a headline title", () => {
    render(
      <FunnelFlowDiagram
        funnelPages={[
          makePage({ price_points: null, offer_details: null, page_title: null }),
        ]}
      />,
    );
    expect(screen.getByText("Upgrade to Pro")).toBeInTheDocument();
  });
});
