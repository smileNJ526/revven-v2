/**
 * @file Tests (competitor-intelligence): the opt-in panel — loading/error/no-site/
 *   empty states, data rendering with JSON narrowing, and the analyze callback.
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
import { ApiError } from "@/v2/api/errors";
import type { OptinPageAnalysis } from "@/v2/features/competitor-intelligence/api";
import { OptinPanel } from "@/v2/features/competitor-intelligence/OptinPanel";

const analysis: OptinPageAnalysis = {
  analyzed_at: "2026-01-05T00:00:00.000Z",
  competitor_id: "c1",
  created_at: "2026-01-05T00:00:00.000Z",
  cta_buttons: ["Get the guide", "Sign up"],
  form_fields: [{ label: "Email", type: "email", required: true }],
  headline: "Grow your list fast",
  html_content: null,
  id: "op1",
  images_found: null,
  page_structure: null,
  page_title: "Opt-in",
  page_url: "https://acme.example/optin",
  scraped_content: null,
  social_proof: [{ type: "testimonial", text: "Loved it!" }],
  subheadline: "The proven playbook",
  trust_elements: [{ type: "badge", text: "SSL secured" }],
  value_proposition: "Double your subscribers.",
};

function base() {
  return {
    website: "https://acme.example",
    analysis: null,
    isLoading: false,
    isError: false,
    error: null,
    isAnalyzing: false,
    onAnalyze: vi.fn(),
  };
}

describe("OptinPanel", () => {
  it("renders a loading state", () => {
    render(<OptinPanel {...base()} isLoading />);
    expect(screen.getByTestId("optin-loading")).toBeInTheDocument();
  });

  it("renders an error state with the backend message", () => {
    render(<OptinPanel {...base()} isError error={new ApiError("Scrape failed.", "x")} />);
    expect(screen.getByText(/scrape failed/i)).toBeInTheDocument();
  });

  it("renders a no-website state", () => {
    render(<OptinPanel {...base()} website={null} />);
    expect(screen.getByText(/no website configured/i)).toBeInTheDocument();
  });

  it("renders the not-analyzed empty state and fires analyze", async () => {
    const onAnalyze = vi.fn();
    render(<OptinPanel {...base()} onAnalyze={onAnalyze} />);
    await userEvent.click(screen.getByRole("button", { name: /analyze opt-in page/i }));
    expect(onAnalyze).toHaveBeenCalledTimes(1);
  });

  it("renders scraped fields when analysis is present and re-analyzes", async () => {
    const onAnalyze = vi.fn();
    render(<OptinPanel {...base()} analysis={analysis} onAnalyze={onAnalyze} />);
    expect(screen.getByText("Grow your list fast")).toBeInTheDocument();
    expect(screen.getByText("Double your subscribers.")).toBeInTheDocument();
    expect(screen.getByText("Get the guide")).toBeInTheDocument();
    expect(screen.getByText("Email")).toBeInTheDocument();
    expect(screen.getByText("SSL secured")).toBeInTheDocument();
    expect(screen.getByText("Loved it!")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /re-analyze/i }));
    expect(onAnalyze).toHaveBeenCalledTimes(1);
  });
});
