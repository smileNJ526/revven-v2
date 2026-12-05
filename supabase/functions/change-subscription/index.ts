/**
 * `change-subscription` — plan changes for an EXISTING active subscription.
 *
 * `create-checkout` deliberately refuses to run for someone who already has an
 * active subscription (that would create a second one in Stripe). Everything a
 * current subscriber can do therefore lives here:
 *
 *   switch                 change tier and/or billing interval
 *   cancel                 stop at the end of the paid period
 *   resume                 undo a pending cancellation
 *   clear_scheduled_change drop a pending downgrade, stay on the current plan
 *
 * Timing follows what the billing page promises the customer:
 *   • Upgrades (and monthly → annual) apply IMMEDIATELY and are invoiced with
 *     proration, so access changes the moment they pay.
 *   • Downgrades (and annual → monthly) are parked on a Stripe subscription
 *     schedule and apply AT THE NEXT RENEWAL, so nobody loses time they paid for.
 *
 * Entitlement itself is never written here — `stripe-webhook` remains the only
 * writer of `user_subscriptions` and the tier roles, so Stripe stays the source
 * of truth whether a change originates here, in the portal, or in the dashboard.
 */
import Stripe from "npm:stripe@14.21.0";
import { createClient } from "npm:@supabase/supabase-js@2.58.0";
import {
  type BillingInterval,
  EXISTING_SUBSCRIPTION_STATUSES,
  isBillingInterval,
  isPaidTier,
  lookupPrice,
  type PaidTier,
  priceIdFor,
  tierRank,
} from "../_shared/billing-prices.ts";
import { SUBSCRIPTIONS_PAUSED_ERROR, subscriptionsPaused } from "../_shared/subscriptions.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
  apiVersion: "2023-10-16",
});

type Action = "switch" | "cancel" | "resume" | "clear_scheduled_change";
const ACTIONS = new Set<Action>(["switch", "cancel", "resume", "clear_scheduled_change"]);

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

/** Detach any pending schedule so the subscription is free to be modified. */
async function releaseSchedule(subscription: Stripe.Subscription): Promise<void> {
  const ref = subscription.schedule;
  const scheduleId = typeof ref === "string" ? ref : ref?.id;
  if (!scheduleId) return;

  try {
    await stripe.subscriptionSchedules.release(scheduleId);
  } catch (err) {
    // Already released/completed schedules throw; that is the state we wanted.
    console.warn(`[change-subscription] Could not release schedule ${scheduleId}:`, err);
  }
}

/**
 * Park a price change on a schedule so it takes effect when the current paid
 * period ends. The customer keeps everything they already paid for.
 */
async function scheduleAtPeriodEnd(
  subscription: Stripe.Subscription,
  currentPriceId: string,
  targetPriceId: string,
  metadata: Record<string, string>,
): Promise<string> {
  // Start from a clean slate: an existing schedule blocks `from_subscription`.
  await releaseSchedule(subscription);

  const schedule = await stripe.subscriptionSchedules.create({
    from_subscription: subscription.id,
  });

  const currentPhase = schedule.phases[schedule.phases.length - 1];

  await stripe.subscriptionSchedules.update(schedule.id, {
    end_behavior: "release",
    phases: [
      {
        items: [{ price: currentPriceId, quantity: 1 }],
        start_date: currentPhase.start_date,
        end_date: currentPhase.end_date,
        proration_behavior: "none",
      },
      {
        items: [{ price: targetPriceId, quantity: 1 }],
        proration_behavior: "none",
        metadata,
      },
    ],
    metadata,
  });

  return new Date(currentPhase.end_date * 1000).toISOString();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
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

    const body = (await req.json().catch(() => ({}))) as {
      action?: string;
      tier?: string;
      interval?: string;
    };

    const action = body.action as Action | undefined;
    if (!action || !ACTIONS.has(action)) {
      return jsonResponse(
        { error: `Invalid action. Expected one of: ${[...ACTIONS].join(", ")}` },
        400,
      );
    }

    // Existing subscribers can still cancel or resume while plans are paused;
    // only moving onto a (new) paid plan is blocked.
    if (action === "switch" && (await subscriptionsPaused(supabaseClient))) {
      return jsonResponse(SUBSCRIPTIONS_PAUSED_ERROR, 403);
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } },
    );

    // `past_due` is included on purpose — a customer whose card failed must
    // still be able to downgrade or cancel rather than being locked out.
    const { data: subRecord } = await supabaseAdmin
      .from("user_subscriptions")
      .select("stripe_subscription_id, subscription_tier, status")
      .eq("user_id", user.id)
      .in("status", [...EXISTING_SUBSCRIPTION_STATUSES])
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!subRecord?.stripe_subscription_id) {
      return jsonResponse(
        {
          error:
            "You don't have an active subscription to change. Choose a plan to get started.",
          no_subscription: true,
        },
        409,
      );
    }

    const subscription = await stripe.subscriptions.retrieve(
      subRecord.stripe_subscription_id,
    );

    /* ----------------------------- cancel / resume ---------------------------- */

    if (action === "cancel") {
      // Release first: a schedule left in place could re-price the subscription
      // after the cancellation date.
      await releaseSchedule(subscription);
      const updated = await stripe.subscriptions.update(subscription.id, {
        cancel_at_period_end: true,
      });
      console.log(`[change-subscription] user=${user.id} cancel_at_period_end`);
      return jsonResponse({
        ok: true,
        action,
        effective: "period_end",
        current_period_end: new Date(updated.current_period_end * 1000).toISOString(),
      });
    }

    if (action === "resume") {
      const updated = await stripe.subscriptions.update(subscription.id, {
        cancel_at_period_end: false,
      });
      console.log(`[change-subscription] user=${user.id} resumed`);
      return jsonResponse({
        ok: true,
        action,
        effective: "immediately",
        current_period_end: new Date(updated.current_period_end * 1000).toISOString(),
      });
    }

    if (action === "clear_scheduled_change") {
      await releaseSchedule(subscription);
      console.log(`[change-subscription] user=${user.id} cleared scheduled change`);
      return jsonResponse({ ok: true, action, effective: "immediately" });
    }

    /* --------------------------------- switch -------------------------------- */

    const tier = String(body.tier ?? "").toLowerCase();
    const interval = String(body.interval ?? "").toLowerCase();

    if (!isPaidTier(tier)) {
      return jsonResponse(
        { error: `Invalid tier "${body.tier}". Expected elite or beast.` },
        400,
      );
    }
    if (!isBillingInterval(interval)) {
      return jsonResponse(
        { error: `Invalid interval "${body.interval}". Expected monthly or annual.` },
        400,
      );
    }

    const targetTier: PaidTier = tier;
    const targetInterval: BillingInterval = interval;
    const targetPriceId = priceIdFor(targetTier, targetInterval);

    if (!targetPriceId) {
      console.error(
        `[change-subscription] No Stripe price configured for ${targetTier}/${targetInterval}.`,
      );
      return jsonResponse(
        {
          error: `${targetInterval === "annual" ? "Annual" : "Monthly"} billing isn't available for the ${targetTier} plan yet.`,
          config_issue: true,
        },
        503,
      );
    }

    const item = subscription.items.data[0];
    const currentPriceRef = item?.price;
    const currentPriceId =
      typeof currentPriceRef === "string" ? currentPriceRef : currentPriceRef?.id ?? null;

    if (!item || !currentPriceId) {
      return jsonResponse({ error: "Your subscription has no billable item to change." }, 409);
    }

    if (currentPriceId === targetPriceId) {
      return jsonResponse({ ok: true, action, unchanged: true, effective: "immediately" });
    }

    const currentResolved = lookupPrice(currentPriceId);
    const currentTier = currentResolved?.tier ?? (subRecord.subscription_tier as PaidTier | null);
    const currentInterval = currentResolved?.interval ?? null;

    // Upgrades bill now; downgrades wait for renewal. When the current price
    // isn't one of ours we can't rank it, so we take the cautious route and
    // schedule — that can never charge someone unexpectedly.
    const isTierUpgrade =
      currentTier != null && tierRank(targetTier) > tierRank(currentTier);
    const isSameTier = currentTier === targetTier;
    const isIntervalUpgrade =
      isSameTier && currentInterval === "monthly" && targetInterval === "annual";
    const applyNow = isTierUpgrade || isIntervalUpgrade;

    const metadata = { tier: targetTier, supabase_user_id: user.id };

    if (applyNow) {
      await releaseSchedule(subscription);
      const updated = await stripe.subscriptions.update(subscription.id, {
        items: [{ id: item.id, price: targetPriceId }],
        proration_behavior: "always_invoice",
        // Surface a failed/authentication-required payment as an error instead
        // of silently leaving an unpaid invoice behind.
        payment_behavior: "error_if_incomplete",
        metadata,
      });

      console.log(
        `[change-subscription] user=${user.id} upgraded to ${targetTier}/${targetInterval}`,
      );
      return jsonResponse({
        ok: true,
        action,
        tier: targetTier,
        interval: targetInterval,
        effective: "immediately",
        current_period_end: new Date(updated.current_period_end * 1000).toISOString(),
      });
    }

    const effectiveAt = await scheduleAtPeriodEnd(
      subscription,
      currentPriceId,
      targetPriceId,
      metadata,
    );

    console.log(
      `[change-subscription] user=${user.id} scheduled ${targetTier}/${targetInterval} for ${effectiveAt}`,
    );
    return jsonResponse({
      ok: true,
      action,
      tier: targetTier,
      interval: targetInterval,
      effective: "period_end",
      effective_at: effectiveAt,
    });
  } catch (error) {
    // Stripe card errors carry a customer-safe message; anything else is ours.
    if (error instanceof Stripe.errors.StripeError) {
      console.error("[change-subscription] Stripe error:", error.message);
      const status = error.type === "StripeCardError" ? 402 : 400;
      return jsonResponse(
        {
          error:
            error.type === "StripeCardError"
              ? `Your card was declined: ${error.message}`
              : `Stripe rejected the change: ${error.message}`,
        },
        status,
      );
    }
    console.error("[change-subscription] Unexpected error:", error);
    return jsonResponse(
      { error: error instanceof Error ? error.message : "Unknown error" },
      500,
    );
  }
});
