/**
 * Plan catalogue for `/v2/billing`.
 *
 * This module holds only PRODUCT COPY — tier names, taglines and the feature
 * bullets shown on each card. Every monetary value is deliberately absent:
 * amounts are read live from Stripe by the `billing-summary` edge function so
 * the page can never drift from what a customer is actually charged.
 *
 * Tier keys are kept in lockstep with `@/components/v2/tier-lock/V2TierLock`
 * (`basic` | `elite` | `beast`) and with the `PAID_TIERS` set used by
 * `create-checkout`, `change-subscription` and `stripe-webhook`.
 */
import type { V2Tier } from "@/components/v2/tier-lock/V2TierLock";

/** How often a subscription bills. Mirrors the Stripe price `recurring.interval`. */
export type BillingInterval = "monthly" | "annual";

/** Tiers that map to a real Stripe price. `basic` is the free default. */
export type PaidTier = Extract<V2Tier, "elite" | "beast">;

export const PAID_TIERS: readonly PaidTier[] = ["elite", "beast"] as const;

/** Display order, lowest to highest. Also used to classify up/downgrades. */
export const TIER_ORDER: readonly V2Tier[] = ["basic", "elite", "beast"] as const;

export function tierRank(tier: V2Tier): number {
  return TIER_ORDER.indexOf(tier);
}

export function isPaidTier(tier: V2Tier): tier is PaidTier {
  return tier === "elite" || tier === "beast";
}

export interface PlanFeature {
  label: string;
  /** `false` renders the bullet struck through, as an explicit "not included". */
  included: boolean;
}

export interface PlanCopy {
  key: V2Tier;
  name: string;
  tagline: string;
  /** Highlights the tier most customers should pick. */
  popular?: boolean;
  features: PlanFeature[];
}

export const INTERVAL_COPY: Record<
  BillingInterval,
  { label: string; sublabel: string; badge?: string }
> = {
  monthly: { label: "Monthly", sublabel: "Billed every month" },
  annual: {
    label: "Annually",
    sublabel: "Billed once a year · 2 months free",
    badge: "Save ~17%",
  },
};

/**
 * Feature bullets mirror what the app actually gates today (see `V2TierGate`
 * usage across the v2 pages). Update these together with the gating, not
 * independently — a bullet that promises an ungated feature is a support ticket.
 */
export const PLAN_COPY: readonly PlanCopy[] = [
  {
    key: "basic",
    name: "Basic",
    tagline: "Get a feel for the platform",
    features: [
      { label: "10 AI presentations / month", included: true },
      { label: "Gamma presentation builder", included: true },
      { label: "Image generation & editing", included: false },
      { label: "Logo generator & AI tools chat", included: false },
      { label: "Video & avatar video", included: false },
    ],
  },
  {
    key: "elite",
    name: "Elite",
    tagline: "The full creative toolkit",
    popular: true,
    features: [
      { label: "Unlimited presentations", included: true },
      { label: "Image generation, editing & morphing", included: true },
      { label: "Logo generator", included: true },
      { label: "AI tools chat", included: true },
      { label: "Web scraper", included: true },
      { label: "10 video credits / month", included: true },
    ],
  },
  {
    key: "beast",
    name: "Beast",
    tagline: "Everything, uncapped",
    features: [
      { label: "Everything in Elite", included: true },
      { label: "Unlimited video credits", included: true },
      { label: "Unlimited avatar video", included: true },
      { label: "Priority generation queue", included: true },
      { label: "Priority support", included: true },
    ],
  },
] as const;

/**
 * Formats a Stripe minor-unit amount (e.g. cents) for display.
 * Zero-decimal currencies are respected so ¥1000 never renders as ¥10.00.
 */
const ZERO_DECIMAL = new Set([
  "bif", "clp", "djf", "gnf", "jpy", "kmf", "krw", "mga",
  "pyg", "rwf", "ugx", "vnd", "vuv", "xaf", "xof", "xpf",
]);

export function formatMoney(
  minorUnits: number,
  currency: string,
  options: { maximumFractionDigits?: number } = {},
): string {
  const code = (currency || "usd").toLowerCase();
  const divisor = ZERO_DECIMAL.has(code) ? 1 : 100;
  const value = minorUnits / divisor;
  const maximumFractionDigits =
    options.maximumFractionDigits ??
    (ZERO_DECIMAL.has(code) ? 0 : Number.isInteger(value) ? 0 : 2);

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: code.toUpperCase(),
    minimumFractionDigits: 0,
    maximumFractionDigits,
  }).format(value);
}

/**
 * Per-month equivalent of a price, so monthly and annual cards stay comparable.
 * Annual prices divide by 12; the caller decides how to label it.
 */
export function perMonthMinorUnits(
  minorUnits: number,
  interval: BillingInterval,
): number {
  return interval === "annual" ? Math.round(minorUnits / 12) : minorUnits;
}
