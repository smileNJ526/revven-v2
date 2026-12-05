/**
 * @file The competitor profile "Offers" tab: active vs historical offers plus a
 *   small insights summary.
 * @layer feature:competitor-intelligence (component)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: takes the loaded offers + query flags as props. The
 * `bonuses`/`payment_options` columns are `Json | null`, narrowed defensively.
 */
import type { ReactElement } from "react";
import { ApiError } from "@/v2/api/errors";
import type { Offer } from "@/v2/features/competitor-intelligence/api";
import { asStringArray } from "@/v2/features/competitor-intelligence/json";

/** Props for {@link OffersPanel}. */
export interface OffersPanelProps {
  /** The loaded offers (any active/inactive mix). */
  readonly offers: readonly Offer[];
  /** Whether the offers query is loading. */
  readonly isLoading: boolean;
  /** Whether the offers query failed. */
  readonly isError: boolean;
  /** The query error, if any. */
  readonly error: unknown;
}

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong.";
}

function formatDate(value: string | null): string {
  if (value === null || value === "") {
    return "—";
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "—" : parsed.toLocaleDateString();
}

function formatPrice(price: number | null): string {
  return typeof price === "number" ? `$${price.toFixed(2)}` : "N/A";
}

/** Renders the offers panel with its loading/empty/data states. */
export function OffersPanel({
  offers,
  isLoading,
  isError,
  error,
}: OffersPanelProps): ReactElement {
  if (isLoading) {
    return (
      <div
        className="rounded-lg border bg-card p-6 text-card-foreground"
        data-testid="offers-loading"
      >
        <p className="text-sm text-muted-foreground">Loading offers…</p>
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

  if (offers.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-lg border bg-card p-10 text-center text-card-foreground">
        <h3 className="text-base font-semibold">No offers tracked yet</h3>
        <p className="max-w-sm text-sm text-muted-foreground">
          Offers will appear here as they&apos;re detected in competitor emails.
        </p>
      </div>
    );
  }

  const active = offers.filter((offer) => offer.is_active === true);
  const historical = offers.filter((offer) => offer.is_active !== true);
  const activePriceSum = active.reduce((sum, offer) => sum + (offer.price ?? 0), 0);
  const avgActivePrice = active.length > 0 ? activePriceSum / active.length : 0;
  const mostPromoted = [...active].sort(
    (a, b) => (b.times_promoted ?? 0) - (a.times_promoted ?? 0),
  )[0];

  return (
    <div className="flex flex-col gap-6">
      <section>
        <h3 className="mb-4 text-base font-semibold">Active offers ({active.length})</h3>
        {active.length === 0 ? (
          <p className="text-sm text-muted-foreground">No active offers.</p>
        ) : (
          <div className="flex flex-col gap-4">
            {active.map((offer) => {
              const bonuses = asStringArray(offer.bonuses);
              const payments = asStringArray(offer.payment_options);
              return (
                <article
                  key={offer.id}
                  className="rounded-lg border bg-card p-6 text-card-foreground"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h4 className="text-lg font-semibold">
                        {offer.offer_name ?? "Untitled offer"}
                      </h4>
                      {offer.offer_type !== null && offer.offer_type !== "" && (
                        <span className="mt-1 inline-block rounded-md bg-muted px-2 py-0.5 text-xs">
                          {offer.offer_type}
                        </span>
                      )}
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-bold text-primary">
                        {formatPrice(offer.price)}
                      </div>
                      {payments.length > 0 && (
                        <p className="mt-1 text-sm text-muted-foreground">{payments.join(", ")}</p>
                      )}
                    </div>
                  </div>

                  {bonuses.length > 0 && (
                    <div className="mt-4">
                      <p className="mb-2 text-sm font-medium">Bonuses ({bonuses.length})</p>
                      <ul className="list-inside list-disc space-y-1 text-sm text-muted-foreground">
                        {bonuses.map((bonus, idx) => (
                          <li key={`${bonus}-${idx.toString()}`}>{bonus}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {offer.guarantee !== null && offer.guarantee !== "" && (
                    <div className="mt-4">
                      <p className="text-sm font-medium">Guarantee</p>
                      <p className="text-sm text-muted-foreground">{offer.guarantee}</p>
                    </div>
                  )}

                  <div className="mt-4 flex items-center justify-between border-t pt-4 text-sm text-muted-foreground">
                    <div>
                      <p>First seen: {formatDate(offer.first_seen_date)}</p>
                      <p>Last promoted: {formatDate(offer.last_seen_date)}</p>
                    </div>
                    <p className="font-medium">Times promoted: {offer.times_promoted ?? 0}</p>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {historical.length > 0 && (
        <section>
          <h3 className="mb-4 text-base font-semibold">
            Historical / retired offers ({historical.length})
          </h3>
          <div className="flex flex-col gap-3">
            {historical.map((offer) => (
              <article
                key={offer.id}
                className="flex items-center justify-between rounded-lg border bg-card p-4 text-card-foreground opacity-70"
              >
                <div>
                  <h4 className="font-medium">{offer.offer_name ?? "Untitled offer"}</h4>
                  <p className="text-sm text-muted-foreground">
                    Last seen: {formatDate(offer.last_seen_date)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold">{formatPrice(offer.price)}</p>
                  <p className="text-sm text-muted-foreground">
                    {offer.times_promoted ?? 0} times
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {active.length > 0 && (
        <section className="rounded-lg border bg-muted p-4 text-card-foreground">
          <h4 className="mb-2 font-medium">Insights</h4>
          <ul className="space-y-1 text-sm text-muted-foreground">
            <li>• Average active offer price: ${avgActivePrice.toFixed(2)}</li>
            {mostPromoted !== undefined && (
              <li>
                • Most promoted: {mostPromoted.offer_name ?? "Untitled offer"} (
                {mostPromoted.times_promoted ?? 0}x)
              </li>
            )}
          </ul>
        </section>
      )}
    </div>
  );
}
