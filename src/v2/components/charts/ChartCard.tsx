/**
 * @file Chart card: shared chrome (title, description, plot area) for charts.
 * @layer components (charts)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Every home/analytics chart renders inside one of these so charts read as
 * one system. Titles name the single series (per the dataviz rules a lone
 * series gets no legend box — the title is its identity).
 */
import type { ReactElement, ReactNode } from "react";

/** Props for {@link ChartCard}. */
export interface ChartCardProps {
  title: string;
  description?: string;
  children: ReactNode;
}

/** Titled card wrapper; the chart itself owns its plot height. */
export function ChartCard({ title, description, children }: ChartCardProps): ReactElement {
  return (
    <div className="rounded-lg border bg-card p-6 text-card-foreground">
      <h3 className="text-sm font-semibold leading-6">{title}</h3>
      {description !== undefined && (
        <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
      )}
      <div className="mt-4">{children}</div>
    </div>
  );
}
