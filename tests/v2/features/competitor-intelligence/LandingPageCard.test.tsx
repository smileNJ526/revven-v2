/**
 * @file Tests (competitor-intelligence): LandingPageCard — headline, metrics,
 *   defensively-narrowed offer_details/cta_buttons, and the CTA link.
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
import type { LandingPageAnalysis } from "@/v2/features/competitor-intelligence/api";
import { LandingPageCard } from "@/v2/features/competitor-intelligence/LandingPageCard";

const base: LandingPageAnalysis = {
  analyzed_at: null,
  created_at: null,
  cta_buttons: ["Get started", "Learn more"],
  cta_url: "https://acme.example/offer",
  email_id: "e1",
  headline: "The best offer",
  html_content: null,
  id: "lp1",
  images_found: null,
  messaging_consistency_score: 90,
  offer_details: { main_offer: "50% off everything", price: "$49" },
  page_structure: null,
  page_title: "Offer page",
  scraped_content: null,
  subheadline: "Limited time",
};

describe("LandingPageCard", () => {
  it("renders headline, subheadline, consistency, offer, and CTAs", () => {
    render(<LandingPageCard page={base} />);
    expect(screen.getByText("The best offer")).toBeInTheDocument();
    expect(screen.getByText("Limited time")).toBeInTheDocument();
    expect(screen.getByText("90%")).toBeInTheDocument();
    expect(screen.getByText("50% off everything")).toBeInTheDocument();
    expect(screen.getByText("$49")).toBeInTheDocument();
    expect(screen.getByText("Get started")).toBeInTheDocument();
    const link = screen.getByRole("link", { name: /acme\.example\/offer/i });
    expect(link).toHaveAttribute("href", "https://acme.example/offer");
    expect(link).toHaveAttribute("target", "_blank");
  });

  it("falls back to page_title and tolerates malformed offer_details", () => {
    const sparse: LandingPageAnalysis = {
      ...base,
      headline: null,
      subheadline: null,
      messaging_consistency_score: null,
      offer_details: "nope" as unknown as LandingPageAnalysis["offer_details"],
      cta_buttons: null,
    };
    render(<LandingPageCard page={sparse} />);
    expect(screen.getByText("Offer page")).toBeInTheDocument();
    expect(screen.queryByText(/messaging consistency/i)).not.toBeInTheDocument();
  });
});
