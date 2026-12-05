/**
 * @file Shared recharts tooltip content, styled with v2 tokens.
 * @layer components (charts)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Pass as `<Tooltip content={<ChartTooltip />} />` on any recharts chart —
 * the hover layer is mandatory for every plot (dataviz rules). Text wears
 * text tokens; the series color appears only as the identity dot.
 */
import type { ReactElement } from "react";
import type { TooltipProps } from "recharts";

/** Recharts injects active/payload/label at render time. */
export type ChartTooltipProps = TooltipProps<number | string, string>;

/** Token-styled tooltip panel: label line + one dot/name/value row per series. */
export function ChartTooltip({ active, payload, label }: ChartTooltipProps): ReactElement | null {
  if (active !== true || payload === undefined || payload.length === 0) {
    return null;
  }

  return (
    <div className="v2-scope min-w-[8rem] rounded-md border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-lg">
      {label !== undefined && label !== "" && <p className="mb-1 font-medium">{String(label)}</p>}
      {payload.map((entry, index) => (
        <p key={entry.dataKey ?? index} className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: entry.color }}
          />
          <span className="text-muted-foreground">{entry.name}</span>
          <span className="ml-auto pl-3 font-medium">{entry.value}</span>
        </p>
      ))}
    </div>
  );
}
