/**
 * @file Competitor Intelligence leaderboard — presentational, themed port.
 * @layer feature:competitor-intelligence (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational only: ranks the tracked competitors by a chosen metric and
 * renders a medal/rank list with progress bars, exactly as v1's leaderboard
 * did. The v1 aggregation read per-email analysis scores; the v2 data layer
 * exposes competitor-level aggregates, so the ranking is driven by those
 * fields (total emails tracked, average emails/week) via metric tabs. Each row
 * links to the competitor's profile.
 */
import { TrophyIcon } from "@heroicons/react/24/outline";
import { useMemo, useState, type ReactElement } from "react";
import { Link } from "react-router";
import type { Competitor } from "./api";
import { competitorIntelligencePaths } from "./paths";

/** The metrics the leaderboard can rank by. */
type MetricKey = "total_emails" | "avg_emails_per_week";

interface MetricTab {
  readonly key: MetricKey;
  readonly label: string;
}

const METRIC_TABS: readonly MetricTab[] = [
  { key: "total_emails", label: "Total emails" },
  { key: "avg_emails_per_week", label: "Emails / week" },
];

/** Props for {@link CompetitorLeaderboard}. */
export interface CompetitorLeaderboardProps {
  /** The competitors to rank. */
  competitors: readonly Competitor[];
}

interface RankRow {
  readonly id: string;
  readonly name: string;
  readonly value: number;
}

function metricValue(competitor: Competitor, metric: MetricKey): number {
  if (metric === "total_emails") {
    return competitor.total_emails ?? 0;
  }
  return competitor.avg_emails_per_week ?? 0;
}

function rankLabel(index: number): string {
  if (index === 0) {
    return "🥇";
  }
  if (index === 1) {
    return "🥈";
  }
  if (index === 2) {
    return "🥉";
  }
  return `#${String(index + 1)}`;
}

/** A ranked list of competitors by a selected metric. */
export function CompetitorLeaderboard({
  competitors,
}: CompetitorLeaderboardProps): ReactElement {
  const [metric, setMetric] = useState<MetricKey>("total_emails");

  const rows = useMemo<RankRow[]>(() => {
    return competitors
      .map((competitor) => ({
        id: competitor.id,
        name: competitor.name,
        value: metricValue(competitor, metric),
      }))
      .sort((a, b) => b.value - a.value);
  }, [competitors, metric]);

  const maxValue = rows.reduce((max, row) => Math.max(max, row.value), 0);

  return (
    <section
      className="rounded-lg border bg-card p-6 text-card-foreground"
      aria-labelledby="ci-leaderboard-heading"
    >
      <div className="mb-4">
        <h2
          id="ci-leaderboard-heading"
          className="flex items-center gap-2 text-lg font-semibold tracking-tight"
        >
          <TrophyIcon aria-hidden="true" className="h-5 w-5 text-primary" />
          Competitor leaderboard
        </h2>
        <p className="text-sm text-muted-foreground">
          Rankings based on tracked email activity.
        </p>
      </div>

      <div className="mb-6 flex flex-wrap gap-2" role="tablist" aria-label="Leaderboard metric">
        {METRIC_TABS.map((tab) => {
          const isActive = tab.key === metric;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                setMetric(tab.key);
              }}
              className={
                isActive
                  ? "rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  : "rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              }
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {rows.length === 0 ? (
        <div className="py-8 text-center text-muted-foreground">
          <p className="font-medium text-foreground">No competitor data yet.</p>
          <p className="mt-1 text-sm">Track competitors to see rankings.</p>
        </div>
      ) : (
        <ol className="space-y-3">
          {rows.map((row, index) => {
            const percent = maxValue > 0 ? Math.round((row.value / maxValue) * 100) : 0;
            return (
              <li key={row.id}>
                <Link
                  to={competitorIntelligencePaths.competitor(row.id)}
                  className="flex items-center gap-4 rounded-lg border p-4 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span
                    aria-hidden="true"
                    className="flex w-10 shrink-0 items-center justify-center text-sm font-semibold text-muted-foreground"
                  >
                    {rankLabel(index)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="truncate font-semibold text-foreground">{row.name}</span>
                      <span className="text-lg font-bold text-foreground">{row.value}</span>
                    </div>
                    <div
                      className="h-2 w-full overflow-hidden rounded-full bg-muted"
                      role="progressbar"
                      aria-valuenow={percent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${String(percent)}%` }}
                      />
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
