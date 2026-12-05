/**
 * @file Tests (competitor-intelligence): EmailAnalysisPanel — scores, mechanics,
 *   offer, and the defensively-narrowed Json arrays.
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
import type { EmailAnalysis } from "@/v2/features/competitor-intelligence/api";
import { EmailAnalysisPanel } from "@/v2/features/competitor-intelligence/EmailAnalysisPanel";

const base: EmailAnalysis = {
  analyzed_at: null,
  copy_framework: "AIDA",
  copy_quality_feedback: "Great copy.",
  copy_quality_score: 82,
  cta_count: 1,
  cta_feedback: "Clear.",
  cta_primary: "Buy now",
  cta_score: 75,
  effectiveness_score: 80,
  email_id: "e1",
  emotional_triggers: ["urgency", "curiosity"],
  hook_type: "question",
  id: "a1",
  images_urls: null,
  key_insights: ["Strong opening"],
  links_extracted: null,
  offer_detected: true,
  offer_price: 49,
  offer_type: "course",
  overall_score: 8,
  proof_elements: ["testimonial"],
  recommendations: [{ issue: "Too long", suggestion: "Shorten", priority: "high" }],
  subject_line_feedback: "Catchy.",
  subject_line_score: 88,
  urgency_level: "high",
  voice_characteristics: null,
};

describe("EmailAnalysisPanel", () => {
  it("renders summary scores and detailed feedback", () => {
    render(<EmailAnalysisPanel analysis={base} />);
    expect(screen.getByTestId("email-analysis-panel")).toBeInTheDocument();
    expect(screen.getByText(/detailed scores/i)).toBeInTheDocument();
    expect(screen.getByText("Great copy.")).toBeInTheDocument();
  });

  it("renders recommendations with priority badges", () => {
    render(<EmailAnalysisPanel analysis={base} />);
    expect(screen.getByText(/recommendations/i)).toBeInTheDocument();
    expect(screen.getByText("Too long")).toBeInTheDocument();
    expect(screen.getByText("Shorten")).toBeInTheDocument();
    // "high" appears both as the recommendation priority and the urgency level.
    expect(screen.getAllByText("high").length).toBeGreaterThanOrEqual(1);
  });

  it("renders offer, triggers, proof, and insights", () => {
    render(<EmailAnalysisPanel analysis={base} />);
    expect(screen.getByText(/offer details/i)).toBeInTheDocument();
    expect(screen.getByText("$49")).toBeInTheDocument();
    expect(screen.getByText("urgency")).toBeInTheDocument();
    expect(screen.getByText("testimonial")).toBeInTheDocument();
    expect(screen.getByText("Strong opening")).toBeInTheDocument();
  });

  it("handles grouped recommendations Json (object of arrays)", () => {
    const grouped: EmailAnalysis = {
      ...base,
      recommendations: {
        subject_line: [{ issue: "Weak subject", suggestion: "Add a number", priority: "medium" }],
        cta: [{ issue: "Buried CTA", suggestion: "Move it up", priority: "low" }],
      },
    };
    render(<EmailAnalysisPanel analysis={grouped} />);
    expect(screen.getByText("Weak subject")).toBeInTheDocument();
    expect(screen.getByText("Buried CTA")).toBeInTheDocument();
  });

  it("tolerates null/malformed Json fields without crashing", () => {
    const sparse: EmailAnalysis = {
      ...base,
      copy_framework: null,
      hook_type: null,
      cta_primary: null,
      offer_detected: false,
      emotional_triggers: null,
      key_insights: "not-an-array" as unknown as EmailAnalysis["key_insights"],
      proof_elements: null,
      recommendations: null,
      subject_line_score: null,
      copy_quality_score: null,
      cta_score: null,
    };
    render(<EmailAnalysisPanel analysis={sparse} />);
    expect(screen.getByTestId("email-analysis-panel")).toBeInTheDocument();
    expect(screen.queryByText(/detailed scores/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/offer details/i)).not.toBeInTheDocument();
    expect(screen.getByText(/copy mechanics/i)).toBeInTheDocument();
  });
});
