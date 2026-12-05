/**
 * @file Tests (competitor-intelligence): LandingPagesPanel — loading/error/empty
 *   and the populated list.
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
import type { LandingPageAnalysis } from "@/v2/features/competitor-intelligence/api";
import { LandingPagesPanel } from "@/v2/features/competitor-intelligence/LandingPagesPanel";

const page: LandingPageAnalysis = {
  analyzed_at: null,
  created_at: null,
  cta_buttons: null,
  cta_url: "https://acme.example/offer",
  email_id: "e1",
  headline: "The best offer",
  html_content: null,
  id: "lp1",
  images_found: null,
  messaging_consistency_score: null,
  offer_details: null,
  page_structure: null,
  page_title: null,
  scraped_content: null,
  subheadline: null,
};

describe("LandingPagesPanel", () => {
  it("shows a loading state", () => {
    render(<LandingPagesPanel pages={[]} isPending isError={false} />);
    expect(screen.getByTestId("landing-pages-loading")).toBeInTheDocument();
  });

  it("shows an error with retry", async () => {
    const onRetry = vi.fn();
    render(
      <LandingPagesPanel
        pages={[]}
        isPending={false}
        isError
        errorMessage="Boom"
        onRetry={onRetry}
      />,
    );
    expect(screen.getByText("Boom")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /retry/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("shows the empty state", () => {
    render(<LandingPagesPanel pages={[]} isPending={false} isError={false} />);
    expect(screen.getByText(/no landing pages mapped/i)).toBeInTheDocument();
  });

  it("renders the landing page list", () => {
    render(<LandingPagesPanel pages={[page]} isPending={false} isError={false} />);
    expect(screen.getByText("The best offer")).toBeInTheDocument();
  });
});
