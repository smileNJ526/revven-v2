/**
 * @file Competitor Intelligence: one landing-page analysis card.
 * @layer feature:competitor-intelligence (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: renders a single landing_page_analysis row. The Json fields
 * (offer_details, cta_buttons) are narrowed defensively before display.
 */
import { ArrowTopRightOnSquareIcon, BoltIcon } from "@heroicons/react/24/outline";
import type { ReactElement } from "react";
import type { LandingPageAnalysis } from "./api";

/** Props for {@link LandingPageCard}. */
export interface LandingPageCardProps {
  /** The landing-page analysis row to render. */
  readonly page: LandingPageAnalysis;
}

/** Reads the main offer / price from the offer_details Json blob. */
function readOffer(value: unknown): { mainOffer: string | null; price: string | null } {
  if (typeof value !== "object" || value === null) {
    return { mainOffer: null, price: null };
  }
  const record = value as Record<string, unknown>;
  const mainOffer = record.main_offer;
  const price = record.price;
  return {
    mainOffer: typeof mainOffer === "string" && mainOffer !== "" ? mainOffer : null,
    price: typeof price === "string" && price !== "" ? price : null,
  };
}

/** Coerces the cta_buttons Json into a list of button labels. */
function readCtaButtons(value: unknown): readonly string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter((item): item is string => typeof item === "string" && item !== "");
}

/** Renders one landing page with its headline, metrics, offer, and CTAs. */
export function LandingPageCard({ page }: LandingPageCardProps): ReactElement {
  const offer = readOffer(page.offer_details);
  const ctaButtons = readCtaButtons(page.cta_buttons);
  const title = page.headline ?? page.page_title;

  return (
    <article className="flex flex-col gap-4 rounded-lg border bg-card p-4 text-card-foreground md:p-6">
      <div className="flex flex-col gap-1">
        {title !== null && title !== "" ? (
          <h3 className="text-lg font-bold">{title}</h3>
        ) : null}
        {page.subheadline !== null && page.subheadline !== "" ? (
          <p className="text-sm text-muted-foreground">{page.subheadline}</p>
        ) : null}
      </div>

      {typeof page.messaging_consistency_score === "number" ? (
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Messaging consistency:</span>
          <span className="font-bold text-card-foreground">
            {page.messaging_consistency_score}%
          </span>
        </div>
      ) : null}

      {offer.mainOffer !== null ? (
        <div className="rounded-lg bg-muted p-3">
          <div className="flex items-start gap-2">
            <BoltIcon aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <div className="flex-1">
              <p className="text-sm">{offer.mainOffer}</p>
              {offer.price !== null ? (
                <p className="mt-1 text-lg font-bold text-primary">{offer.price}</p>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {ctaButtons.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {ctaButtons.map((cta, index) => (
            <span
              key={`${cta}-${index.toString()}`}
              className="rounded-full border px-3 py-1 text-sm"
            >
              {cta}
            </span>
          ))}
        </div>
      ) : null}

      <div className="flex items-center gap-2 border-t pt-3 text-sm text-muted-foreground">
        <ArrowTopRightOnSquareIcon aria-hidden="true" className="h-4 w-4 shrink-0" />
        <a
          href={page.cta_url}
          target="_blank"
          rel="noreferrer"
          className="truncate underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {page.cta_url}
        </a>
      </div>
    </article>
  );
}
