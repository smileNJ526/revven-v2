/**
 * @file Weekly-activity bar chart: prompt creation over the trailing weeks.
 * @layer components (charts)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Dataviz rules applied: single series in --chart-1 (no legend — the card
 * title names it); thin bars with 4px rounded tops anchored to the baseline;
 * recessive dashed grid, no axis lines; hover tooltip by default; and an
 * sr-only table twin so the numbers are readable without the plot.
 */
import type { ReactElement } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartTooltip } from "@/v2/components/charts/ChartTooltip";
import type { WeeklyCount } from "@/v2/features/overview/api";

/** Props for {@link ActivityBarChart}. */
export interface ActivityBarChartProps {
  /** Trailing weeks, oldest first (WorkOverview.promptsPerWeek). */
  weeks: readonly WeeklyCount[];
}

function formatWeek(weekStartIso: string): string {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${weekStartIso}T00:00:00Z`));
}

/** Bars per week + sr-only table twin; empty state when the window is silent. */
export function ActivityBarChart({ weeks }: ActivityBarChartProps): ReactElement {
  const total = weeks.reduce((sum, week) => sum + week.count, 0);

  if (total === 0) {
    return (
      <p className="py-12 text-center text-sm text-muted-foreground">
        No prompts in the last {weeks.length} weeks — new activity lands here.
      </p>
    );
  }

  const data = weeks.map((week) => ({ ...week, label: formatWeek(week.weekStart) }));

  return (
    <div>
      <div className="h-52">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -24 }}>
            <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeDasharray="3 3" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              interval="preserveStartEnd"
              tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
            />
            <YAxis
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
            />
            <Tooltip cursor={{ fill: "hsl(var(--muted) / 0.5)" }} content={<ChartTooltip />} />
            <Bar
              dataKey="count"
              name="Prompts"
              fill="hsl(var(--chart-1))"
              radius={[4, 4, 0, 0]}
              maxBarSize={24}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Table twin for screen readers (and the contrast-WARN relief rule) */}
      <table className="sr-only" aria-label="Prompts per week">
        <thead>
          <tr>
            <th scope="col">Week starting</th>
            <th scope="col">Prompts</th>
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week.weekStart}>
              <td>{week.weekStart}</td>
              <td>{week.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
