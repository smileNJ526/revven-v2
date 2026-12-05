/**
 * @file Stats row: bordered grid of stat tiles (name, value, optional delta).
 * @layer templates — components adapted from external templates
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Extracted from the Tailwind Plus "Cashflow" template's stats section on its
 * second use (home overview + DashboardTemplate). Purely presentational.
 */
import type { ReactElement } from "react";
import { cn } from "@/shared/utils";

/** One stat tile: name, formatted value, optional delta. */
export interface DashboardStat {
  name: string;
  value: string;
  /** Optional delta, e.g. "+4.75%"; omitted → no delta rendered. */
  change?: string;
  changeType?: "positive" | "negative";
}

/** Props for {@link StatsRow}. */
export interface StatsRowProps {
  stats: readonly DashboardStat[];
}

/** Responsive 1/2/4-column stat grid with the template's border rhythm. */
export function StatsRow({ stats }: StatsRowProps): ReactElement {
  return (
    <div className="border-b border-t">
      <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, statIdx) => (
          <div
            key={stat.name}
            className={cn(
              statIdx % 2 === 1 ? "sm:border-l" : statIdx === 2 ? "lg:border-l" : "",
              "flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2 border-t px-4 py-10 sm:px-6 lg:border-t-0 xl:px-8",
            )}
          >
            <dt className="text-sm font-medium leading-6 text-muted-foreground">{stat.name}</dt>
            {stat.change !== undefined && (
              <dd
                className={cn(
                  stat.changeType === "negative" ? "text-destructive" : "text-muted-foreground",
                  "text-xs font-medium",
                )}
              >
                {stat.change}
              </dd>
            )}
            <dd className="w-full flex-none text-3xl font-medium leading-10 tracking-tight">
              {stat.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
