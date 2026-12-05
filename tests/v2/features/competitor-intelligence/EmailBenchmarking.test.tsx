/**
 * @file Tests (competitor-intelligence): the EmailBenchmarking comparison card —
 *   trend counts, per-metric rows, and the zero-score skip.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component test: nothing is mocked; it renders with supplied
 * scores and its output is asserted directly.
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  EmailBenchmarking,
  type BenchmarkScores,
} from "@/v2/features/competitor-intelligence/EmailBenchmarking";

const competitor: BenchmarkScores = {
  subjectLineScore: 80,
  copyQualityScore: 80,
  ctaScore: 80,
  effectivenessScore: 80,
};
const industry: BenchmarkScores = {
  subjectLineScore: 70,
  copyQualityScore: 70,
  ctaScore: 70,
  effectivenessScore: 70,
};

describe("EmailBenchmarking", () => {
  it("renders a row for every non-zero metric", () => {
    const current: BenchmarkScores = {
      subjectLineScore: 90,
      copyQualityScore: 60,
      ctaScore: 75,
      effectivenessScore: 88,
    };
    render(
      <EmailBenchmarking
        currentScores={current}
        competitorAverage={competitor}
        industryBenchmark={industry}
      />,
    );

    expect(screen.getByText("Subject Line")).toBeInTheDocument();
    expect(screen.getByText("Copy Quality")).toBeInTheDocument();
    expect(screen.getByText("CTA Effectiveness")).toBeInTheDocument();
    expect(screen.getByText("Overall Effectiveness")).toBeInTheDocument();
  });

  it("skips metrics whose current score is zero", () => {
    const current: BenchmarkScores = {
      subjectLineScore: 0,
      copyQualityScore: 0,
      ctaScore: 0,
      effectivenessScore: 0,
    };
    render(
      <EmailBenchmarking
        currentScores={current}
        competitorAverage={competitor}
        industryBenchmark={industry}
      />,
    );

    expect(screen.queryByText("Subject Line")).not.toBeInTheDocument();
    expect(screen.queryByText("Overall Effectiveness")).not.toBeInTheDocument();
  });

  it("summarizes how many metrics beat the competitor and industry averages", () => {
    // 3 metrics beat competitor (>80); all 4 beat industry (>70).
    const current: BenchmarkScores = {
      subjectLineScore: 90,
      copyQualityScore: 85,
      ctaScore: 82,
      effectivenessScore: 78,
    };
    render(
      <EmailBenchmarking
        currentScores={current}
        competitorAverage={competitor}
        industryBenchmark={industry}
      />,
    );

    expect(screen.getByText("3/4 vs Competitor")).toBeInTheDocument();
    expect(screen.getByText("4/4 vs Industry")).toBeInTheDocument();
  });

  it("renders the how-to-read helper text", () => {
    const current: BenchmarkScores = {
      subjectLineScore: 90,
      copyQualityScore: 85,
      ctaScore: 82,
      effectivenessScore: 78,
    };
    render(
      <EmailBenchmarking
        currentScores={current}
        competitorAverage={competitor}
        industryBenchmark={industry}
      />,
    );

    expect(screen.getByText(/how to read/i)).toBeInTheDocument();
  });
});
