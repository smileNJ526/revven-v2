/**
 * @file Video-credit top-up pricing (client display mirror).
 * @layer feature:top-up (pricing)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * MIRROR of supabase/functions/_shared/credit-pricing.ts. This copy is for
 * DISPLAY ONLY — the charged amount is always recomputed server-side in
 * create-credit-checkout, so a tampered client can never set its own price.
 * Keep both files in sync when prices change.
 */

/** A fixed credit pack shown as a buy card. */
export interface CreditPack {
  readonly id: string;
  readonly label: string;
  readonly credits: number;
  readonly priceCents: number;
  readonly badge?: string;
}

export const CREDIT_PACKS: readonly CreditPack[] = [
  { id: "starter", label: "Starter", credits: 10, priceCents: 900 },
  { id: "pro", label: "Pro", credits: 25, priceCents: 1900, badge: "Popular" },
  { id: "power", label: "Power", credits: 60, priceCents: 3900, badge: "Best value" },
  { id: "bulk", label: "Bulk", credits: 150, priceCents: 7900 },
];

export const CUSTOM_MIN = 5;
export const CUSTOM_MAX = 300;

/** Suggested custom amounts shown as quick-pick chips. */
export const CUSTOM_PRESETS: readonly number[] = [15, 40, 80, 120];

// Marginal per-credit pricing for custom amounts (cents per credit):
//   credits 1–20  -> 90c    21–50 -> 75c    51+ -> 60c
const CUSTOM_TIERS: readonly { limit: number; cents: number }[] = [
  { limit: 20, cents: 90 },
  { limit: 50, cents: 75 },
  { limit: Number.POSITIVE_INFINITY, cents: 60 },
];

/** Total price (cents) for a custom credit amount, using marginal tiers. */
export function customPriceCents(credits: number): number {
  let lower = 0;
  let total = 0;
  for (const tier of CUSTOM_TIERS) {
    if (credits <= lower) break;
    const inThisTier = Math.min(credits, tier.limit) - lower;
    total += inThisTier * tier.cents;
    lower = tier.limit;
  }
  return total;
}

/** Formats a cent amount as a USD string, e.g. 3900 -> "$39". */
export function formatUsd(cents: number): string {
  const dollars = cents / 100;
  const hasFraction = Math.round(cents) % 100 !== 0;
  return `$${dollars.toLocaleString("en-US", {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

/** Effective per-credit price as a USD string, e.g. "$0.65 / credit". */
export function perCreditLabel(cents: number, credits: number): string {
  if (credits <= 0) return "";
  const per = cents / credits / 100;
  return `$${per.toFixed(2)} / credit`;
}
