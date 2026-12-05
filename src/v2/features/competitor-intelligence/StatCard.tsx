/**
 * @file Competitor Intelligence dashboard stat tile — presentational.
 * @layer feature:competitor-intelligence (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational only: an icon + label + value + hint tile used to render the
 * dashboard summary stats. Stateless; the page owns the data.
 */
import { type ComponentType, type ReactElement, type SVGProps } from "react";

/** Props for {@link StatCard}. */
export interface StatCardProps {
  /** Short label for the metric. */
  label: string;
  /** The value to display (formatted upstream). */
  value: string | number;
  /** Supporting hint under the value. */
  hint: string;
  /** A heroicons outline icon component. */
  icon: ComponentType<SVGProps<SVGSVGElement>>;
}

/** A single dashboard summary stat tile. */
export function StatCard({ label, value, hint, icon: Icon }: StatCardProps): ReactElement {
  return (
    <div className="rounded-lg border bg-card p-5 text-card-foreground">
      <div className="flex items-center gap-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="text-2xl font-bold leading-tight text-foreground">{value}</p>
          <p className="text-xs text-muted-foreground">{hint}</p>
        </div>
      </div>
    </div>
  );
}
