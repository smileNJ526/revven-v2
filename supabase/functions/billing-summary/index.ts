/**
 * `billing-summary` — everything `/v2/billing` needs to render, in one call.
 *
 * Returns the caller's live subscription (reconciled against Stripe, like
 * `check-subscription`), their default card, any pending scheduled plan change,
 * and the real price of every configured tier/interval.
 *
 * Prices are read from Stripe rather than hardcoded in the client so the page
 * can never advertise an amount that differs from what is actually charged.
 */
import Stripe from "npm:stripe@14.21.0";
import { createClient } from "npm:@supabase/supabase-js@2.58.0";
import {
  type BillingInterval,
  EXISTING_SUBSCRIPTION_STATUSES,
  lookupPrice,
  missingPriceConfig,
  type PaidTier,
  priceCatalog,
} from "../_shared/billing-prices.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
  apiVersion: "2023-10-16",
});

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

interface CatalogPrice {
  tier: PaidTier;
  interval: BillingInterval;
  price_id: string;
  unit_amount: number;
  currency: string;
}

/** Live amounts for every configured price. Unconfigured combos are omitted. */
async function loadCatalog(): Promise<{ prices: CatalogPrice[]; unavailable: string[] }> {
  const configured = priceCatalog().filter((entry) => entry.priceId);
  const unavailable: string[] = [];

  const prices = await Promise.all(
    configured.map(async (entry) => {
      try {
        const price = await stripe.prices.retrieve(entry.priceId!);
        if (price.unit_amount == null) {
          unavailable.push(entry.envVar);
          return null;
        }
        return {
          tier: entry.tier,
          interval: entry.interval,
          price_id: price.id,
          unit_amount: price.unit_amount,
          currency: price.currency,
        } satisfies CatalogPrice;
      } catch (err) {
        // A rotated or deleted price must not take the whole page down — the
        // tier is simply not offered until the secret is corrected.
        console.error(`[billing-summary] Could not load ${entry.envVar}:`, err);
        unavailable.push(entry.envVar);
        return null;
      }
    }),
  );

  return {
    prices: prices.filter((p): p is CatalogPrice => p !== null),
    unavailable,
  };
}

/** Brand + last4 of the card that will be charged, when we can determine it. */
async function loadPaymentMethod(
  subscription: Stripe.Subscription | null,
  customerId: string | null,
): Promise<{ brand: string; last4: string } | null> {
  try {
    const pmRef =
      subscription?.default_payment_method ??
      (customerId
        ? (await stripe.customers.retrieve(customerId)) as Stripe.Customer
        : null);

    let paymentMethod: Stripe.PaymentMethod | null = null;

    if (typeof pmRef === "string") {
      paymentMethod = await stripe.paymentMethods.retrieve(pmRef);
    } else if (pmRef && "invoice_settings" in pmRef) {
      const defaultPm = pmRef.invoice_settings?.default_payment_method;
      if (typeof defaultPm === "string") {
        paymentMethod = await stripe.paymentMethods.retrieve(defaultPm);
      } else if (defaultPm) {
        paymentMethod = defaultPm as Stripe.PaymentMethod;
      }
    } else if (pmRef) {
      paymentMethod = pmRef as Stripe.PaymentMethod;
    }

    const card = paymentMethod?.card;
    return card ? { brand: card.brand, last4: card.last4 } : null;
  } catch (err) {
    console.error("[billing-summary] Could not load payment method:", err);
    return null;
  }
}

/**
 * A pending plan change parked on a subscription schedule (how downgrades and
 * annual→monthly switches are applied "at next renewal").
 */
function readScheduledChange(
  schedule: Stripe.SubscriptionSchedule | null,
  currentPriceId: string | null,
): { tier: PaidTier; interval: BillingInterval; effective_at: string } | null {
  if (!schedule || schedule.status === "released" || schedule.status === "canceled") {
    return null;
  }

  const phases = schedule.phases ?? [];
  if (phases.length < 2) return null;

  const upcoming = phases[phases.length - 1];
  const priceRef = upcoming.items?.[0]?.price;
  const priceId = typeof priceRef === "string" ? priceRef : priceRef?.id ?? null;
  if (!priceId || priceId === currentPriceId) return null;

  const resolved = lookupPrice(priceId);
  if (!resolved) return null;

  return {
    tier: resolved.tier,
    interval: resolved.interval,
    effective_at: new Date(upcoming.start_date * 1000).toISOString(),
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return jsonResponse({ error: "Unauthorized: missing bearer token" }, 401);
    }

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false } },
    );

    const {
      data: { user },
      error: userError,
    } = await supabaseClient.auth.getUser();

    if (userError || !user) {
      return jsonResponse({ error: "Unauthorized: invalid token" }, 401);
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } },
    );

    // Includes `past_due` so a customer with a failed card still sees (and can
    // manage) the subscription they actually have, instead of being shown the
    // free plan and invited to buy a second one.
    const { data: subRecord } = await supabaseAdmin
      .from("user_subscriptions")
      .select("*")
      .eq("user_id", user.id)
      .in("status", [...EXISTING_SUBSCRIPTION_STATUSES])
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const catalog = await loadCatalog();

    // No active subscription → Basic. Still return the catalogue so the page
    // can render its pricing and offer an upgrade.
    if (!subRecord?.stripe_subscription_id) {
      return jsonResponse({
        subscribed: false,
        // Nothing in Stripe to change or cancel.
        manageable: false,
        tier: "basic",
        status: subRecord?.status ?? "inactive",
        interval: null,
        current_period_end: null,
        cancel_at_period_end: false,
        scheduled_change: null,
        payment_method: null,
        prices: catalog.prices,
        config: { missing: missingPriceConfig(), unavailable: catalog.unavailable },
      });
    }

    let stripeSub: Stripe.Subscription | null = null;
    try {
      stripeSub = await stripe.subscriptions.retrieve(subRecord.stripe_subscription_id, {
        expand: ["schedule"],
      });
    } catch (err) {
      console.error("[billing-summary] Stripe retrieve failed, falling back to DB:", err);
    }

    // Fall back to the stored record when Stripe is unreachable, so the page
    // degrades to "last known state" instead of erroring out.
    if (!stripeSub) {
      return jsonResponse({
        subscribed: subRecord.status === "active",
        // The record exists and carries a Stripe subscription id, so it can
        // still be managed even though we couldn't reach Stripe to confirm.
        manageable: true,
        tier: subRecord.subscription_tier ?? "basic",
        status: subRecord.status ?? "inactive",
        interval: null,
        current_period_end: subRecord.current_period_end ?? null,
        cancel_at_period_end: Boolean(subRecord.cancel_at_period_end),
        scheduled_change: null,
        payment_method: null,
        prices: catalog.prices,
        stale: true,
        config: { missing: missingPriceConfig(), unavailable: catalog.unavailable },
      });
    }

    const currentPriceRef = stripeSub.items.data[0]?.price;
    const currentPriceId =
      typeof currentPriceRef === "string" ? currentPriceRef : currentPriceRef?.id ?? null;
    const resolved = lookupPrice(currentPriceId);

    const status =
      stripeSub.status === "active" || stripeSub.status === "trialing"
        ? "active"
        : stripeSub.status === "past_due"
        ? "past_due"
        : "canceled";

    const schedule =
      stripeSub.schedule && typeof stripeSub.schedule !== "string"
        ? (stripeSub.schedule as Stripe.SubscriptionSchedule)
        : null;

    const customerId =
      typeof stripeSub.customer === "string" ? stripeSub.customer : stripeSub.customer?.id ?? null;

    return jsonResponse({
      subscribed: status === "active",
      // `subscribed` gates entitlement; `manageable` gates the billing UI. A
      // past_due subscription is not entitled but is very much manageable.
      manageable: status !== "canceled",
      // Prefer the tier implied by the live price; fall back to the stored one
      // for legacy subscriptions bought on a price we no longer reference.
      tier: resolved?.tier ?? subRecord.subscription_tier ?? "basic",
      status,
      interval: resolved?.interval ?? null,
      current_period_end: new Date(stripeSub.current_period_end * 1000).toISOString(),
      cancel_at_period_end: stripeSub.cancel_at_period_end,
      scheduled_change: readScheduledChange(schedule, currentPriceId),
      payment_method: await loadPaymentMethod(stripeSub, customerId),
      prices: catalog.prices,
      config: { missing: missingPriceConfig(), unavailable: catalog.unavailable },
    });
  } catch (error) {
    console.error("[billing-summary] Unexpected error:", error);
    return jsonResponse(
      { error: error instanceof Error ? error.message : "Unknown error" },
      500,
    );
  }
});
