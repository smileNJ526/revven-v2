/**
 * @file A pricing-comparison table across a competitor's analyzed funnel pages.
 * @layer feature:competitor-intelligence (component)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: takes the funnel pages as props. `price_points`/`offer_details`
 * are `Json | null`, narrowed via the json helpers.
 */
import { ArrowTopRightOnSquareIcon } from "@heroicons/react/24/outline";
import type { ReactElement } from "react";
import type { FunnelPage } from "@/v2/features/competitor-intelligence/api";
import { mainOffer, optionalString, pricePoints } from "@/v2/features/competitor-intelligence/json";

/** Props for {@link PricingComparisonTable}. */
export interface PricingComparisonTableProps {
  /** The competitor's funnel pages (in any order). */
  readonly funnelPages: readonly FunnelPage[];
}

/** Renders the offer-stack pricing table, or null when no analyzed pages. */
export function PricingComparisonTable({
  funnelPages,
}: PricingComparisonTableProps): ReactElement | null {
  const analyzed = [...funnelPages]
    .filter((page) => optionalString(page.analyzed_at) !== null)
    .sort((a, b) => a.sequence_order - b.sequence_order);

  if (analyzed.length === 0) {
    return null;
  }

  return (
    <section className="rounded-lg border bg-card p-6 text-card-foreground">
      <h3 className="text-base font-semibold">Complete offer stack</h3>
      <p className="mb-4 text-sm text-muted-foreground">
        Pricing comparison across the entire funnel sequence.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b text-xs text-muted-foreground">
              <th scope="col" className="py-2 pr-4 font-medium">
                Step
              </th>
              <th scope="col" className="py-2 pr-4 font-medium">
                Type
              </th>
              <th scope="col" className="py-2 pr-4 font-medium">
                Offer
              </th>
              <th scope="col" className="py-2 pr-4 font-medium">
                Pricing
              </th>
              <th scope="col" className="py-2 pr-4 font-medium">
                Details
              </th>
              <th scope="col" className="py-2 font-medium">
                Page
              </th>
            </tr>
          </thead>
          <tbody>
            {analyzed.map((page) => {
              const prices = pricePoints(page.price_points);
              const offer = mainOffer(page.offer_details);
              const title =
                optionalString(page.page_title) ??
                optionalString(page.headline) ??
                "Untitled";
              return (
                <tr key={page.id} className="border-b align-top">
                  <td className="py-3 pr-4 font-medium">{page.sequence_order}</td>
                  <td className="py-3 pr-4">
                    <span className="rounded-md bg-muted px-2 py-0.5 text-xs">{page.page_type}</span>
                  </td>
                  <td className="py-3 pr-4">{title}</td>
                  <td className="py-3 pr-4">
                    {prices.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {prices.map((price, idx) => (
                          <span
                            key={`${price.price}-${idx.toString()}`}
                            className="rounded-md bg-muted px-2 py-0.5 text-xs"
                          >
                            {price.price}
                            {price.recurring ? " /mo" : ""}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">No pricing</span>
                    )}
                  </td>
                  <td className="py-3 pr-4 text-xs text-muted-foreground">{offer ?? "—"}</td>
                  <td className="py-3">
                    <a
                      href={page.page_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                    >
                      View
                      <ArrowTopRightOnSquareIcon aria-hidden="true" className="h-3 w-3" />
                    </a>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
