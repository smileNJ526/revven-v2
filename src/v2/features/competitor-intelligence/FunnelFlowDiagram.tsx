/**
 * @file A vertical funnel-flow diagram: renders analyzed funnel pages in sequence
 *   order, connected by arrows.
 * @layer feature:competitor-intelligence (component)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: takes the funnel pages as props. `price_points` is
 * `Json | null`, narrowed via {@link pricePoints}.
 */
import { ArrowDownIcon } from "@heroicons/react/24/outline";
import type { ReactElement } from "react";
import type { FunnelPage } from "@/v2/features/competitor-intelligence/api";
import { mainOffer, optionalString, pricePoints } from "@/v2/features/competitor-intelligence/json";

/** Props for {@link FunnelFlowDiagram}. */
export interface FunnelFlowDiagramProps {
  /** The competitor's funnel pages (in any order). */
  readonly funnelPages: readonly FunnelPage[];
}

function formatType(type: string): string {
  return type.replace(/_/g, " ").toUpperCase();
}

/** Renders the vertical funnel flow of analyzed pages, or null when empty. */
export function FunnelFlowDiagram({ funnelPages }: FunnelFlowDiagramProps): ReactElement | null {
  const analyzed = [...funnelPages]
    .filter((page) => optionalString(page.analyzed_at) !== null)
    .sort((a, b) => a.sequence_order - b.sequence_order);

  if (analyzed.length === 0) {
    return null;
  }

  return (
    <section className="rounded-lg border bg-card p-6 text-card-foreground">
      <h3 className="text-base font-semibold">Funnel flow</h3>
      <p className="mb-4 text-sm text-muted-foreground">
        Visual representation of the sales funnel sequence.
      </p>
      <div className="flex flex-col gap-2">
        {analyzed.map((page, index) => {
          const prices = pricePoints(page.price_points);
          const offer = mainOffer(page.offer_details);
          const title =
            optionalString(page.page_title) ??
            optionalString(page.headline) ??
            "Untitled page";
          return (
            <div key={page.id}>
              <div className="rounded-lg border bg-muted p-4">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    {page.sequence_order}
                  </span>
                  <span className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                    {formatType(page.page_type)}
                  </span>
                </div>
                <h4 className="mt-2 text-sm font-semibold">{title}</h4>
                {prices.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {prices.map((price, idx) => (
                      <span
                        key={`${price.price}-${idx.toString()}`}
                        className="rounded-md bg-card px-2 py-0.5 text-xs"
                      >
                        {price.price}
                        {price.recurring ? " /mo" : ""}
                      </span>
                    ))}
                  </div>
                )}
                {offer !== null && (
                  <p className="mt-2 rounded bg-card p-2 text-xs text-muted-foreground">{offer}</p>
                )}
              </div>
              {index < analyzed.length - 1 && (
                <div className="flex justify-center py-2">
                  <ArrowDownIcon aria-hidden="true" className="h-6 w-6 text-muted-foreground" />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
