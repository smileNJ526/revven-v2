/**
 * Subscription bindings for `/v2/billing`.
 *
 * Three edge functions back this hook set:
 *   `billing-summary`      current plan + card + live Stripe prices
 *   `create-checkout`      first-time subscribers (no active subscription)
 *   `change-subscription`  everyone who already subscribes
 *   `customer-portal`      Stripe-hosted payment-method management
 *
 * The split between checkout and change matters: `create-checkout` refuses to
 * run for an existing subscriber, because a second Checkout session would
 * create a second Stripe subscription. `planAction()` below decides which of
 * the two a given button press needs.
 */
import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { edgeErrorMessage } from "@/lib/edgeError";
import type { V2Tier } from "@/components/v2/tier-lock/V2TierLock";
import {
  type BillingInterval,
  isPaidTier,
  type PaidTier,
  tierRank,
} from "@/lib/billingPlans";

const SUMMARY_KEY = ["billing", "summary"] as const;

/** A live Stripe price for one tier/interval combination. */
export interface CatalogPrice {
  tier: PaidTier;
  interval: BillingInterval;
  priceId: string;
  /** Minor units (cents for USD). */
  unitAmount: number;
  currency: string;
}

export interface ScheduledChange {
  tier: PaidTier;
  interval: BillingInterval;
  /** ISO timestamp when the pending change takes effect. */
  effectiveAt: string;
}

export interface BillingSummary {
  /** Entitled today — false while a payment is past due. */
  subscribed: boolean;
  /**
   * Has a live Stripe subscription to change or cancel. True for `past_due`,
   * where the customer is not entitled but must still reach the billing UI.
   */
  manageable: boolean;
  tier: V2Tier;
  status: string;
  interval: BillingInterval | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  scheduledChange: ScheduledChange | null;
  paymentMethod: { brand: string; last4: string } | null;
  prices: CatalogPrice[];
  /** True when Stripe was unreachable and this is the last known state. */
  stale: boolean;
  /** Price env vars that are unset or unreadable — surfaced to admins. */
  configIssues: string[];
}

interface RawPrice {
  tier?: string;
  interval?: string;
  price_id?: string;
  unit_amount?: number;
  currency?: string;
}

interface RawSummary {
  subscribed?: boolean;
  manageable?: boolean;
  tier?: string;
  status?: string;
  interval?: string | null;
  current_period_end?: string | null;
  cancel_at_period_end?: boolean;
  scheduled_change?: { tier?: string; interval?: string; effective_at?: string } | null;
  payment_method?: { brand?: string; last4?: string } | null;
  prices?: RawPrice[];
  stale?: boolean;
  config?: { missing?: string[]; unavailable?: string[] };
}

function asTier(value: unknown): V2Tier {
  return value === "elite" || value === "beast" ? value : "basic";
}

function asInterval(value: unknown): BillingInterval | null {
  return value === "monthly" || value === "annual" ? value : null;
}

function normalizeSummary(raw: RawSummary): BillingSummary {
  const prices: CatalogPrice[] = (raw.prices ?? []).flatMap((p) => {
    const interval = asInterval(p.interval);
    if (!isPaidTier(asTier(p.tier)) || !interval) return [];
    if (typeof p.price_id !== "string" || typeof p.unit_amount !== "number") return [];
    return [
      {
        tier: asTier(p.tier) as PaidTier,
        interval,
        priceId: p.price_id,
        unitAmount: p.unit_amount,
        currency: p.currency ?? "usd",
      },
    ];
  });

  const scheduledTier = asTier(raw.scheduled_change?.tier);
  const scheduledInterval = asInterval(raw.scheduled_change?.interval);
  const scheduledChange: ScheduledChange | null =
    raw.scheduled_change && isPaidTier(scheduledTier) && scheduledInterval
      ? {
          tier: scheduledTier as PaidTier,
          interval: scheduledInterval,
          effectiveAt: raw.scheduled_change.effective_at ?? "",
        }
      : null;

  const card = raw.payment_method;

  return {
    subscribed: raw.subscribed === true,
    manageable: raw.manageable === true,
    tier: asTier(raw.tier),
    status: typeof raw.status === "string" ? raw.status : "inactive",
    interval: asInterval(raw.interval),
    currentPeriodEnd: raw.current_period_end ?? null,
    cancelAtPeriodEnd: raw.cancel_at_period_end === true,
    scheduledChange,
    paymentMethod:
      card && typeof card.brand === "string" && typeof card.last4 === "string"
        ? { brand: card.brand, last4: card.last4 }
        : null,
    prices,
    stale: raw.stale === true,
    configIssues: [...(raw.config?.missing ?? []), ...(raw.config?.unavailable ?? [])],
  };
}

export async function fetchBillingSummary(): Promise<BillingSummary> {
  const { data, error } = await supabase.functions.invoke<RawSummary>("billing-summary");
  if (error) {
    throw new Error(await edgeErrorMessage(error, "Could not load your billing details."));
  }
  if (!data || typeof data !== "object") {
    throw new Error("Could not load your billing details.");
  }
  return normalizeSummary(data);
}

export function useBillingSummary(): UseQueryResult<BillingSummary> {
  return useQuery({
    queryKey: SUMMARY_KEY,
    queryFn: fetchBillingSummary,
    staleTime: 1000 * 30,
  });
}

/* -------------------------------------------------------------------------- */
/*  First subscription — Stripe Checkout                                       */
/* -------------------------------------------------------------------------- */

export interface CheckoutSelection {
  tier: PaidTier;
  interval: BillingInterval;
}

/**
 * Starts Checkout for a user with no active subscription and returns the URL
 * to redirect to. Return URLs point back at the current page so the summary
 * can refresh in place.
 */
export async function startSubscriptionCheckout(
  selection: CheckoutSelection,
): Promise<string> {
  const returnBase = `${window.location.origin}${window.location.pathname}`;

  const { data, error } = await supabase.functions.invoke<{ url?: string }>(
    "create-checkout",
    {
      body: {
        tier: selection.tier,
        interval: selection.interval,
        success_url: `${returnBase}?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${returnBase}?checkout=canceled`,
      },
    },
  );

  if (error) {
    throw new Error(await edgeErrorMessage(error, "Could not start checkout. Try again."));
  }
  const url = data?.url;
  if (typeof url !== "string" || url === "") {
    throw new Error("Checkout could not be started. Try again.");
  }
  return url;
}

export function useStartSubscriptionCheckout(): UseMutationResult<
  string,
  Error,
  CheckoutSelection
> {
  return useMutation({
    mutationKey: ["billing", "checkout"],
    mutationFn: startSubscriptionCheckout,
  });
}

/* -------------------------------------------------------------------------- */
/*  Existing subscription — plan changes                                       */
/* -------------------------------------------------------------------------- */

export type ChangeRequest =
  | { action: "switch"; tier: PaidTier; interval: BillingInterval }
  | { action: "cancel" }
  | { action: "resume" }
  | { action: "clear_scheduled_change" };

export interface ChangeResult {
  ok: boolean;
  /** Whether the change took effect now or is parked until renewal. */
  effective: "immediately" | "period_end";
  effectiveAt: string | null;
  unchanged: boolean;
}

export async function changeSubscription(request: ChangeRequest): Promise<ChangeResult> {
  const { data, error } = await supabase.functions.invoke<{
    ok?: boolean;
    effective?: string;
    effective_at?: string;
    current_period_end?: string;
    unchanged?: boolean;
  }>("change-subscription", { body: request });

  if (error) {
    throw new Error(await edgeErrorMessage(error, "Could not update your plan. Try again."));
  }

  return {
    ok: data?.ok === true,
    effective: data?.effective === "period_end" ? "period_end" : "immediately",
    effectiveAt: data?.effective_at ?? data?.current_period_end ?? null,
    unchanged: data?.unchanged === true,
  };
}

/** Plan changes always invalidate the summary so the page reflects Stripe. */
export function useChangeSubscription(): UseMutationResult<
  ChangeResult,
  Error,
  ChangeRequest
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["billing", "change"],
    mutationFn: changeSubscription,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SUMMARY_KEY });
    },
  });
}

/* -------------------------------------------------------------------------- */
/*  Stripe billing portal — payment methods & invoices                         */
/* -------------------------------------------------------------------------- */

export async function openBillingPortal(): Promise<string> {
  const { data, error } = await supabase.functions.invoke<{ url?: string }>(
    "customer-portal",
    { body: { return_url: window.location.href } },
  );

  if (error) {
    throw new Error(await edgeErrorMessage(error, "Could not open the billing portal."));
  }
  const url = data?.url;
  if (typeof url !== "string" || url === "") {
    throw new Error("Could not open the billing portal.");
  }
  return url;
}

export function useBillingPortal(): UseMutationResult<string, Error, void> {
  return useMutation({
    mutationKey: ["billing", "portal"],
    mutationFn: openBillingPortal,
  });
}

/* -------------------------------------------------------------------------- */
/*  Which button does a given plan card show?                                  */
/* -------------------------------------------------------------------------- */

export type PlanActionKind =
  | "current"
  | "checkout"
  | "upgrade"
  | "downgrade"
  | "switch-interval"
  | "cancel"
  | "unavailable";

export interface PlanAction {
  kind: PlanActionKind;
  label: string;
  /** True when the change bills the customer straight away. */
  immediate: boolean;
  disabled: boolean;
}

/**
 * Decides what the CTA on a tier card should do, given the current
 * subscription and the interval the user is currently viewing.
 */
export function planAction(
  cardTier: V2Tier,
  viewInterval: BillingInterval,
  summary: BillingSummary | undefined,
  priceAvailable: boolean,
): PlanAction {
  const currentTier = summary?.tier ?? "basic";
  const currentInterval = summary?.interval ?? null;
  // `manageable`, not `subscribed`: a past_due customer still has a live Stripe
  // subscription to change or cancel — offering them checkout again would
  // create a second subscription.
  const manageable = summary?.manageable === true && isPaidTier(currentTier);

  if (cardTier === "basic") {
    return manageable
      ? { kind: "cancel", label: "Cancel subscription", immediate: false, disabled: false }
      : { kind: "current", label: "Current plan", immediate: false, disabled: true };
  }

  if (!priceAvailable) {
    return { kind: "unavailable", label: "Not available", immediate: false, disabled: true };
  }

  if (!manageable) {
    return {
      kind: "checkout",
      label: `Choose ${cardTier === "beast" ? "Beast" : "Elite"}`,
      immediate: true,
      disabled: false,
    };
  }

  if (cardTier === currentTier && viewInterval === currentInterval) {
    return { kind: "current", label: "Current plan", immediate: false, disabled: true };
  }

  if (cardTier === currentTier) {
    const toAnnual = viewInterval === "annual";
    return {
      kind: "switch-interval",
      label: toAnnual ? "Switch to annual" : "Switch to monthly",
      immediate: toAnnual,
      disabled: false,
    };
  }

  const isUpgrade = tierRank(cardTier) > tierRank(currentTier);
  return isUpgrade
    ? {
        kind: "upgrade",
        label: `Upgrade to ${cardTier === "beast" ? "Beast" : "Elite"}`,
        immediate: true,
        disabled: false,
      }
    : {
        kind: "downgrade",
        label: `Downgrade to ${cardTier === "beast" ? "Beast" : "Elite"}`,
        immediate: false,
        disabled: false,
      };
}
