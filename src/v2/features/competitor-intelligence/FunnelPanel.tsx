/**
 * @file The competitor profile "Funnel" tab: composes the funnel-flow diagram and
 *   the pricing-comparison table over the competitor's mapped funnel pages.
 * @layer feature:competitor-intelligence (component)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: takes the funnel pages + query flags as props.
 */
import type { ReactElement } from "react";
import { ApiError } from "@/v2/api/errors";
import type { FunnelPage } from "@/v2/features/competitor-intelligence/api";
import { FunnelFlowDiagram } from "@/v2/features/competitor-intelligence/FunnelFlowDiagram";
import { PricingComparisonTable } from "@/v2/features/competitor-intelligence/PricingComparisonTable";
import { optionalString } from "@/v2/features/competitor-intelligence/json";

/** Props for {@link FunnelPanel}. */
export interface FunnelPanelProps {
  /** The competitor's funnel pages. */
  readonly funnelPages: readonly FunnelPage[];
  /** Whether the funnel query is loading. */
  readonly isLoading: boolean;
  /** Whether the funnel query failed. */
  readonly isError: boolean;
  /** The query error, if any. */
  readonly error: unknown;
}

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong.";
}

/** Renders the funnel panel with its loading/empty/data states. */
export function FunnelPanel({
  funnelPages,
  isLoading,
  isError,
  error,
}: FunnelPanelProps): ReactElement {
  if (isLoading) {
    return (
      <div
        className="rounded-lg border bg-card p-6 text-card-foreground"
        data-testid="funnel-loading"
      >
        <p className="text-sm text-muted-foreground">Loading funnel…</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-lg border bg-card p-6 text-card-foreground">
        <p className="text-sm font-medium text-destructive">{errorMessage(error)}</p>
      </div>
    );
  }

  const analyzedCount = funnelPages.filter(
    (page) => optionalString(page.analyzed_at) !== null,
  ).length;

  if (analyzedCount === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-lg border bg-card p-10 text-center text-card-foreground">
        <h3 className="text-base font-semibold">No funnel pages yet</h3>
        <p className="max-w-sm text-sm text-muted-foreground">
          Analyzed funnel pages for this competitor will appear here as a flow and pricing table.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <FunnelFlowDiagram funnelPages={funnelPages} />
      <PricingComparisonTable funnelPages={funnelPages} />
    </div>
  );
}
