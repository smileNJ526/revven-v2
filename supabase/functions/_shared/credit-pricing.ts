// Server-authoritative pricing for video-credit top-ups.
//
// This is the SINGLE SOURCE OF TRUTH for what a purchase costs. The client has a
// mirror (src/v2/features/top-up/pricing.ts) for display only — the charged
// amount is ALWAYS computed here so a tampered client can never set its own price.
// Keep the two in sync when prices change.

export interface CreditPack {
  /** Stable id used by the client "Buy pack" buttons. */
  id: string;
  /** Display name. */
  label: string;
  /** Credits granted. */
  credits: number;
  /** Price in cents (USD). */
  priceCents: number;
  /** Optional marketing badge. */
  badge?: string;
}

export const CREDIT_PACKS: readonly CreditPack[] = [
  { id: "starter", label: "Starter", credits: 10, priceCents: 900 },
  { id: "pro", label: "Pro", credits: 25, priceCents: 1900, badge: "Popular" },
  { id: "power", label: "Power", credits: 60, priceCents: 3900, badge: "Best value" },
  { id: "bulk", label: "Bulk", credits: 150, priceCents: 7900 },
];

export const CUSTOM_MIN = 5;
export const CUSTOM_MAX = 300;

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

/**
 * True when `amountCents` is a legitimate price for exactly `credits`.
 *
 * Used by the webhook to re-derive the entitlement from the money actually
 * captured, so a forged `metadata.credits` cannot mint credits that were never
 * paid for. Accepts either a fixed pack price or the custom marginal formula —
 * pack prices are discounted below the formula, so both must be allowed.
 */
export function isValidPurchaseAmount(credits: number, amountCents: number): boolean {
  if (!Number.isInteger(credits) || credits <= 0) return false;
  if (CREDIT_PACKS.some((p) => p.credits === credits && p.priceCents === amountCents)) {
    return true;
  }
  return (
    credits >= CUSTOM_MIN &&
    credits <= CUSTOM_MAX &&
    customPriceCents(credits) === amountCents
  );
}

/**
 * Resolve a purchase request into a validated { credits, amountCents }.
 * Accepts either a pack id or a raw custom credit amount. Throws on anything
 * that isn't a legitimate, in-range purchase.
 */
export function resolvePurchase(input: { pack?: string; credits?: number }): {
  credits: number;
  amountCents: number;
  label: string;
} {
  if (input.pack) {
    const pack = CREDIT_PACKS.find((p) => p.id === input.pack);
    if (!pack) throw new Error(`Unknown credit pack "${input.pack}"`);
    return { credits: pack.credits, amountCents: pack.priceCents, label: `${pack.label} pack` };
  }

  const credits = Number(input.credits);
  if (!Number.isInteger(credits) || credits < CUSTOM_MIN || credits > CUSTOM_MAX) {
    throw new Error(
      `credits must be a whole number between ${CUSTOM_MIN} and ${CUSTOM_MAX}`,
    );
  }
  return { credits, amountCents: customPriceCents(credits), label: `${credits} credits` };
}
