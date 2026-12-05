/**
 * @file Work-distribution donut: share of the user's work by type.
 * @layer components (charts)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Dataviz rules applied: slices keep the FIXED categorical order they are
 * passed in (--chart-1..4, never re-sorted or cycled); 2px card-colored
 * stroke = the mandatory surface gap between fills; the value-labeled HTML
 * legend + the StatsRow numbers above are the visible-label relief the light
 * palette's contrast WARN requires; hover tooltip ships by default; the
 * center hero number summarizes the whole.
 */
import type { ReactElement } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { ChartTooltip } from "@/v2/components/charts/ChartTooltip";

/** One donut slice (identity + magnitude). */
export interface DonutSlice {
  name: string;
  value: number;
}

/** Props for {@link WorkDistributionDonut}. */
export interface WorkDistributionDonutProps {
  /** Slices in fixed categorical order — the order defines the colors. */
  slices: readonly DonutSlice[];
}

const SLICE_COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
] as const;

function sliceColor(index: number): string {
  return SLICE_COLORS[index % SLICE_COLORS.length] ?? SLICE_COLORS[0];
}

/** Donut with center total and a value-labeled legend; empty state when all zero. */
export function WorkDistributionDonut({ slices }: WorkDistributionDonutProps): ReactElement {
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);

  if (total === 0) {
    return (
      <p className="py-12 text-center text-sm text-muted-foreground">
        Nothing to chart yet — your work distribution appears here once you create something.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="relative mx-auto h-52 w-full max-w-xs">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={[...slices]}
              dataKey="value"
              nameKey="name"
              innerRadius="65%"
              outerRadius="90%"
              paddingAngle={2}
              strokeWidth={2}
              stroke="hsl(var(--card))"
              isAnimationActive={false}
            >
              {slices.map((slice, index) => (
                <Cell key={slice.name} fill={sliceColor(index)} />
              ))}
            </Pie>
            <Tooltip content={<ChartTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-semibold tracking-tight">{total}</span>
          <span className="text-xs text-muted-foreground">Total works</span>
        </div>
      </div>

      {/* Value-labeled legend (identity is never color-alone) */}
      <ul role="list" className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        {slices.map((slice, index) => (
          <li key={slice.name} className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: sliceColor(index) }}
            />
            <span className="truncate text-muted-foreground">{slice.name}</span>
            <span className="ml-auto font-medium">{slice.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
