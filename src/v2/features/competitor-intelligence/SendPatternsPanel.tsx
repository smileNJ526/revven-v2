/**
 * @file The competitor profile "Send Patterns" tab: summary of send cadence and
 *   timing, with a "Recalculate" action.
 * @layer feature:competitor-intelligence (component)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: takes the competitor's aggregate send fields + a recalculate
 * callback. The v2 recalculate edge function persists onto the competitor row,
 * which the profile re-reads, so this panel renders from those fields.
 */
import {
  CalendarDaysIcon,
  ClockIcon,
  ArrowPathIcon,
  ArrowTrendingUpIcon,
} from "@heroicons/react/24/outline";
import type { ReactElement } from "react";

/** Props for {@link SendPatternsPanel}. */
export interface SendPatternsPanelProps {
  /** Average emails sent per week. */
  readonly avgEmailsPerWeek: number;
  /** The most common send day (e.g. "Tuesday"), or null. */
  readonly mostCommonDay: string | null;
  /** The most common send time (e.g. "09:00:00"), or null. */
  readonly mostCommonTime: string | null;
  /** Total emails captured. */
  readonly totalEmails: number;
  /** Whether a recalculation is in flight. */
  readonly isRecalculating: boolean;
  /** Triggers a send-pattern recalculation. */
  readonly onRecalculate: () => void;
}

function cadenceLabel(perWeek: number): string {
  if (perWeek >= 7) {
    return "daily+";
  }
  if (perWeek >= 3) {
    return "frequent";
  }
  return "occasional";
}

/** Renders the send-patterns panel (empty vs summary states). */
export function SendPatternsPanel({
  avgEmailsPerWeek,
  mostCommonDay,
  mostCommonTime,
  totalEmails,
  isRecalculating,
  onRecalculate,
}: SendPatternsPanelProps): ReactElement {
  const hasData = avgEmailsPerWeek > 0 || mostCommonDay !== null || mostCommonTime !== null;

  if (!hasData) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-lg border bg-card p-10 text-center text-card-foreground">
        <CalendarDaysIcon aria-hidden="true" className="h-10 w-10 text-muted-foreground" />
        <h3 className="text-base font-semibold">No pattern data yet</h3>
        <p className="max-w-sm text-sm text-muted-foreground">
          Calculate send patterns to see when this competitor typically emails.
        </p>
        <button
          type="button"
          onClick={onRecalculate}
          disabled={isRecalculating}
          className="mt-2 inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {isRecalculating && <ArrowPathIcon aria-hidden="true" className="h-4 w-4 animate-spin" />}
          {isRecalculating ? "Calculating…" : "Calculate patterns"}
        </button>
      </div>
    );
  }

  const peakTime = mostCommonTime !== null ? mostCommonTime.slice(0, 5) : "N/A";

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-lg border bg-card p-6 text-card-foreground">
          <div className="mb-2 flex items-center gap-3">
            <ArrowTrendingUpIcon aria-hidden="true" className="h-5 w-5 text-primary" />
            <h3 className="font-semibold">Send frequency</h3>
          </div>
          <p className="mb-1 text-3xl font-bold text-primary">{avgEmailsPerWeek.toFixed(1)}</p>
          <p className="text-sm text-muted-foreground">
            emails/week ({totalEmails} total) — {cadenceLabel(avgEmailsPerWeek)}
          </p>
        </div>

        <div className="rounded-lg border bg-card p-6 text-card-foreground">
          <div className="mb-2 flex items-center gap-3">
            <CalendarDaysIcon aria-hidden="true" className="h-5 w-5 text-primary" />
            <h3 className="font-semibold">Peak day</h3>
          </div>
          <p className="mb-1 text-2xl font-bold text-primary">{mostCommonDay ?? "N/A"}</p>
          <p className="text-sm text-muted-foreground">Most common send day</p>
        </div>

        <div className="rounded-lg border bg-card p-6 text-card-foreground">
          <div className="mb-2 flex items-center gap-3">
            <ClockIcon aria-hidden="true" className="h-5 w-5 text-primary" />
            <h3 className="font-semibold">Peak time</h3>
          </div>
          <p className="mb-1 text-2xl font-bold text-primary">{peakTime}</p>
          <p className="text-sm text-muted-foreground">Most common send time</p>
        </div>
      </div>

      <div className="flex justify-center">
        <button
          type="button"
          onClick={onRecalculate}
          disabled={isRecalculating}
          className="inline-flex items-center gap-2 rounded-md border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowPathIcon aria-hidden="true" className={`h-4 w-4 ${isRecalculating ? "animate-spin" : ""}`} />
          {isRecalculating ? "Recalculating…" : "Recalculate patterns"}
        </button>
      </div>
    </div>
  );
}
