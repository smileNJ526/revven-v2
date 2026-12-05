/**
 * @file Competitor Intelligence: a labelled score chip + optional progress bar.
 * @layer feature:competitor-intelligence (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: renders a single AI score with an accessible bar. The `max`
 * defaults to 100; the summary badges pass max=10. Null/undefined scores render
 * an em dash so callers never branch on absence.
 */
import type { ReactElement } from "react";

/** Props for {@link ScoreBadge}. */
export interface ScoreBadgeProps {
  /** The score label, e.g. "Subject Line". */
  readonly label: string;
  /** The score value, or null when not scored. */
  readonly score: number | null | undefined;
  /** The maximum possible score. @defaultValue 100 */
  readonly max?: number;
  /** Optional feedback shown beneath the bar. */
  readonly feedback?: string | null;
  /** Render the compact (no-bar) variant used in the summary row. */
  readonly compact?: boolean;
}

/** Renders one score as a badge, an optional bar, and optional feedback. */
export function ScoreBadge({
  label,
  score,
  max = 100,
  feedback,
  compact = false,
}: ScoreBadgeProps): ReactElement {
  const hasScore = typeof score === "number";
  const percent = hasScore ? Math.max(0, Math.min(100, (score / max) * 100)) : 0;

  if (compact) {
    return (
      <div className="text-center">
        <p className="mb-1 text-xs text-muted-foreground">{label}</p>
        <p className="text-2xl font-bold text-card-foreground">
          {hasScore ? score : "—"}
          <span className="text-sm text-muted-foreground">/{max}</span>
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-medium text-card-foreground">{label}</span>
        <span className="font-bold text-card-foreground">
          {hasScore ? score : "—"}/{max}
        </span>
      </div>
      <div
        className="h-2 w-full overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-label={label}
        aria-valuenow={hasScore ? score : undefined}
        aria-valuemin={0}
        aria-valuemax={max}
      >
        <div
          className="h-full rounded-full bg-primary"
          style={{ width: `${percent.toString()}%` }}
        />
      </div>
      {feedback !== null && feedback !== undefined && feedback !== "" ? (
        <p className="mt-2 rounded-md bg-muted p-3 text-sm text-muted-foreground">{feedback}</p>
      ) : null}
    </div>
  );
}
