/**
 * Single source of truth for "which Stripe price is which plan".
 *
 * `create-checkout`, `change-subscription` and `billing-summary` all resolve
 * prices through here so they can never disagree about what a tier costs or
 * what a given price id means.
 *
 * Configure as Supabase function secrets (Dashboard → Edge Functions → Secrets):
 *
 *   STRIPE_PRICE_ID_ELITE          Elite, billed monthly   (already in use)
 *   STRIPE_PRICE_ID_BEAST          Beast, billed monthly   (already in use)
 *   STRIPE_PRICE_ID_ELITE_ANNUAL   Elite, billed yearly
 *   STRIPE_PRICE_ID_BEAST_ANNUAL   Beast, billed yearly
 *
 * IMPORTANT — the annual price must sit on the SAME Stripe *product* as its
 * monthly counterpart (or on a product whose `metadata.tier` is `elite`/`beast`,
 * or whose name contains "elite"/"beast"). `stripe-webhook` resolves a
 * subscriber's tier from the product, so an annual price on an unrelated
 * product would leave a paying customer without their role.
 */

export type PaidTier = "elite" | "beast";
export type BillingInterval = "monthly" | "annual";

/**
 * `user_subscriptions.status` values that mean the person still HAS a Stripe
 * subscription.
 *
 * `stripe-webhook` only ever writes active / past_due / canceled. `past_due` is
 * a failed payment inside Stripe's retry window, NOT a cancellation — the
 * subscription is still live. Treating it as "no subscription" would let the
 * customer start a second Checkout and end up paying twice, so every lookup
 * that asks "do they already subscribe?" must use this list rather than
 * filtering on `status = 'active'`.
 */
export const EXISTING_SUBSCRIPTION_STATUSES = ["active", "past_due"] as const;

export const PAID_TIERS: readonly PaidTier[] = ["elite", "beast"] as const;
export const BILLING_INTERVALS: readonly BillingInterval[] = ["monthly", "annual"] as const;

export type PriceKey = `${PaidTier}:${BillingInterval}`;

/** Env var backing each tier/interval combination. */
export const PRICE_ENV_VARS: Record<PriceKey, string> = {
  "elite:monthly": "STRIPE_PRICE_ID_ELITE",
  "elite:annual": "STRIPE_PRICE_ID_ELITE_ANNUAL",
  "beast:monthly": "STRIPE_PRICE_ID_BEAST",
  "beast:annual": "STRIPE_PRICE_ID_BEAST_ANNUAL",
};

export function isPaidTier(value: unknown): value is PaidTier {
  return value === "elite" || value === "beast";
}

export function isBillingInterval(value: unknown): value is BillingInterval {
  return value === "monthly" || value === "annual";
}

/** Rank used to classify a plan change as an upgrade or a downgrade. */
export function tierRank(tier: PaidTier | "basic"): number {
  return tier === "beast" ? 2 : tier === "elite" ? 1 : 0;
}

/** Configured Stripe price id for a tier/interval, or null when unset. */
export function priceIdFor(tier: PaidTier, interval: BillingInterval): string | null {
  const value = Deno.env.get(PRICE_ENV_VARS[`${tier}:${interval}`]);
  return value && value.trim() !== "" ? value.trim() : null;
}

export interface CatalogEntry {
  tier: PaidTier;
  interval: BillingInterval;
  envVar: string;
  priceId: string | null;
}

/** Every tier/interval combination with its configured price id (or null). */
export function priceCatalog(): CatalogEntry[] {
  const entries: CatalogEntry[] = [];
  for (const tier of PAID_TIERS) {
    for (const interval of BILLING_INTERVALS) {
      entries.push({
        tier,
        interval,
        envVar: PRICE_ENV_VARS[`${tier}:${interval}`],
        priceId: priceIdFor(tier, interval),
      });
    }
  }
  return entries;
}

/**
 * Reverse lookup: which tier/interval does this price id represent?
 * Returns null for any price that is not one of ours.
 *
 * This is the allowlist that makes a client-supplied `price_id` safe — without
 * it a caller could subscribe themselves to an arbitrary (e.g. $0) price.
 */
export function lookupPrice(
  priceId: string | null | undefined,
): { tier: PaidTier; interval: BillingInterval } | null {
  if (!priceId) return null;
  for (const entry of priceCatalog()) {
    if (entry.priceId && entry.priceId === priceId) {
      return { tier: entry.tier, interval: entry.interval };
    }
  }
  return null;
}

/** Env vars that are expected but unset — surfaced in diagnostics. */
export function missingPriceConfig(): string[] {
  return priceCatalog().filter((e) => !e.priceId).map((e) => e.envVar);
}
