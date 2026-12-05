/**
 * @file Email benchmarking comparison — presentational; renders a metric-by-metric
 *   comparison of the user's scores against competitor and industry averages.
 * @layer feature:competitor-intelligence (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it takes three {@link BenchmarkScores} sets and draws a
 * progress-bar comparison per metric, with trend arrows relative to the
 * competitor and industry averages. It never fetches — the page supplies the
 * scores (faithful port of the v1 EmailBenchmarking card, re-themed to v2
 * tokens; the v1 tool feeds it partly mock benchmark values, preserved here).
 */
import {
  ArrowTrendingDownIcon,
  ArrowTrendingUpIcon,
  MinusIcon,
} from "@heroicons/react/24/outline";
import { type ReactElement } from "react";

/** The four scores compared per side (0-100). */
export interface BenchmarkScores {
  /** Subject-line score. */
  readonly subjectLineScore: number;
  /** Copy-quality score. */
  readonly copyQualityScore: number;
  /** CTA-effectiveness score. */
  readonly ctaScore: number;
  /** Overall-effectiveness score. */
  readonly effectivenessScore: number;
}

/** Props for {@link EmailBenchmarking}. */
export interface EmailBenchmarkingProps {
  /** The user's own average scores. */
  readonly currentScores: BenchmarkScores;
  /** The selected competitors' average scores. */
  readonly competitorAverage: BenchmarkScores;
  /** Industry best-practice benchmark scores. */
  readonly industryBenchmark: BenchmarkScores;
}

const METRICS: readonly { readonly key: keyof BenchmarkScores; readonly label: string }[] = [
  { key: "subjectLineScore", label: "Subject Line" },
  { key: "copyQualityScore", label: "Copy Quality" },
  { key: "ctaScore", label: "CTA Effectiveness" },
  { key: "effectivenessScore", label: "Overall Effectiveness" },
];

function clampPercent(value: number): number {
  if (value < 0) {
    return 0;
  }
  if (value > 100) {
    return 100;
  }
  return value;
}

function trendIcon(diff: number): ReactElement {
  if (diff > 5) {
    return <ArrowTrendingUpIcon className="h-3.5 w-3.5 text-primary" aria-hidden="true" />;
  }
  if (diff < -5) {
    return <ArrowTrendingDownIcon className="h-3.5 w-3.5 text-destructive" aria-hidden="true" />;
  }
  return <MinusIcon className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />;
}

function trendTextClass(diff: number): string {
  if (diff > 5) {
    return "text-primary";
  }
  if (diff < -5) {
    return "text-destructive";
  }
  return "text-muted-foreground";
}

function ProgressBar({
  value,
  opacityClass,
}: {
  readonly value: number;
  readonly opacityClass: string;
}): ReactElement {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-muted" role="presentation">
      <div
        className={`h-full rounded-full bg-primary ${opacityClass}`}
        style={{ width: `${clampPercent(value).toString()}%` }}
      />
    </div>
  );
}

function ScoreComparison({
  label,
  current,
  competitorAvg,
  industry,
}: {
  readonly label: string;
  readonly current: number;
  readonly competitorAvg: number;
  readonly industry: number;
}): ReactElement {
  const vsCompetitor = current - competitorAvg;
  const vsIndustry = current - industry;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-card-foreground">{label}</span>
        <span className="text-lg font-bold text-card-foreground">{current.toString()}/100</span>
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between">
          <span className="text-xs text-muted-foreground">This Email</span>
        </div>
        <ProgressBar value={current} opacityClass="opacity-100" />
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between">
          <span className="text-xs text-muted-foreground">Competitor Avg</span>
          <div className="flex items-center gap-1">
            {trendIcon(vsCompetitor)}
            <span className={`text-xs font-medium ${trendTextClass(vsCompetitor)}`}>
              {vsCompetitor > 0 ? "+" : ""}
              {vsCompetitor.toFixed(0)}
            </span>
          </div>
        </div>
        <ProgressBar value={competitorAvg} opacityClass="opacity-60" />
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between">
          <span className="text-xs text-muted-foreground">Industry Benchmark</span>
          <div className="flex items-center gap-1">
            {trendIcon(vsIndustry)}
            <span className={`text-xs font-medium ${trendTextClass(vsIndustry)}`}>
              {vsIndustry > 0 ? "+" : ""}
              {vsIndustry.toFixed(0)}
            </span>
          </div>
        </div>
        <ProgressBar value={industry} opacityClass="opacity-40" />
      </div>
    </div>
  );
}

/** Renders the benchmark comparison card for the user's email scores. */
export function EmailBenchmarking({
  currentScores,
  competitorAverage,
  industryBenchmark,
}: EmailBenchmarkingProps): ReactElement {
  let aboveCompetitor = 0;
  let aboveIndustry = 0;
  for (const metric of METRICS) {
    if (currentScores[metric.key] > competitorAverage[metric.key]) {
      aboveCompetitor += 1;
    }
    if (currentScores[metric.key] > industryBenchmark[metric.key]) {
      aboveIndustry += 1;
    }
  }
  const total = METRICS.length;

  return (
    <div className="flex flex-col gap-6 rounded-lg border bg-card p-6 text-card-foreground">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h3 className="text-lg font-semibold">Benchmark Comparison</h3>
        <div className="flex flex-wrap gap-2">
          <span className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
            {aboveCompetitor.toString()}/{total.toString()} vs Competitor
          </span>
          <span className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
            {aboveIndustry.toString()}/{total.toString()} vs Industry
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-6">
        {METRICS.map((metric) =>
          currentScores[metric.key] > 0 ? (
            <ScoreComparison
              key={metric.key}
              label={metric.label}
              current={currentScores[metric.key]}
              competitorAvg={competitorAverage[metric.key]}
              industry={industryBenchmark[metric.key]}
            />
          ) : null,
        )}
      </div>

      <div className="rounded-lg bg-muted/50 p-4">
        <p className="text-xs text-muted-foreground">
          <strong className="font-semibold text-card-foreground">How to read:</strong> Up arrows
          indicate your emails perform better than the comparison. Down arrows show areas where they
          underperform. The competitor average is calculated from all analyzed emails; industry
          benchmarks represent best practices from high-performing campaigns.
        </p>
      </div>
    </div>
  );
}
