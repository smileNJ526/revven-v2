import Stripe from "npm:stripe@14.21.0";
import { createClient } from "npm:@supabase/supabase-js@2.58.0";
import { isValidPurchaseAmount } from "../_shared/credit-pricing.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
  apiVersion: "2023-10-16",
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  try {
    const body = await req.text();
    const signature = req.headers.get("stripe-signature");

    if (!signature) {
      return new Response(JSON.stringify({ error: "Missing signature" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Try both test and live secrets (in case webhook comes from either)
    const testSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET_TEST") || "";
    const liveSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET_LIVE") || "";
    const fallbackSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET") || "";

    let event: Stripe.Event;
    let usedSecret = "";
    
    try {
      // Try test secret first
      if (testSecret) {
        try {
          event = await stripe.webhooks.constructEventAsync(body, signature, testSecret);
          usedSecret = "test";
        } catch (testError) {
          // Test secret didn't work, try live secret
          if (liveSecret) {
            try {
              event = await stripe.webhooks.constructEventAsync(body, signature, liveSecret);
              usedSecret = "live";
            } catch (liveError) {
              // Both failed, try fallback
              if (fallbackSecret) {
                event = await stripe.webhooks.constructEventAsync(body, signature, fallbackSecret);
                usedSecret = "fallback";
              } else {
                throw testError; // Use first error
              }
            }
          } else if (fallbackSecret) {
            event = await stripe.webhooks.constructEventAsync(body, signature, fallbackSecret);
            usedSecret = "fallback";
          } else {
            throw testError;
          }
        }
      } else if (liveSecret) {
        // No test secret, try live
        try {
          event = await stripe.webhooks.constructEventAsync(body, signature, liveSecret);
          usedSecret = "live";
        } catch (liveError) {
          if (fallbackSecret) {
            event = await stripe.webhooks.constructEventAsync(body, signature, fallbackSecret);
            usedSecret = "fallback";
          } else {
            throw liveError;
          }
        }
      } else if (fallbackSecret) {
        // Only fallback available
        event = await stripe.webhooks.constructEventAsync(body, signature, fallbackSecret);
        usedSecret = "fallback";
      } else {
        return new Response(JSON.stringify({ error: "No webhook secret configured" }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    } catch (err) {
      console.error("Webhook signature verification failed:", err);
      return new Response(
        JSON.stringify({ error: `Webhook Error: ${err instanceof Error ? err.message : "Unknown error"}` }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // A deployment must only act on events from its own Stripe mode. Without
    // this, a deployment that carries both secrets lets the low-value TEST
    // signing secret mint real entitlements: anyone holding it can sign a
    // synthetic checkout.session.completed and post it here (see
    // scripts/verify-stripe-billing.mjs for exactly that mechanism).
    const isLiveDeployment = (Deno.env.get("STRIPE_SECRET_KEY") || "").startsWith("sk_live");
    // Absent livemode means test mode, matching Stripe's own default.
    const eventIsLive = event.livemode === true;
    if (eventIsLive !== isLiveDeployment) {
      console.error(
        `Rejecting ${eventIsLive ? "live" : "test"}-mode event ${event.id} on a ` +
          `${isLiveDeployment ? "live" : "test"} deployment (verified with ${usedSecret} secret)`,
      );
      return new Response(JSON.stringify({ error: "Event mode does not match this deployment" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Belt and braces: a test-mode secret must never validate a live event.
    if ((usedSecret === "test" && eventIsLive) || (usedSecret === "live" && !eventIsLive)) {
      console.error(`Rejecting event ${event.id}: ${usedSecret} secret cannot sign livemode=${eventIsLive}`);
      return new Response(JSON.stringify({ error: "Signing secret does not match event mode" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    console.log(`Processing webhook event: ${event.type} using ${usedSecret} secret`);

    // Handle different event types
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        await handleCheckoutCompleted(supabase, session);
        break;
      }

      // Delayed-notification payment methods (bank debits, Cash App Pay) settle
      // after the session completes, so the completed event arrives unpaid and
      // is skipped. Without this case the customer pays and never receives the
      // credits — and Stripe never retries, because we answered 200. Both the
      // credit grant and the subscription upsert are idempotent.
      case "checkout.session.async_payment_succeeded": {
        const session = event.data.object as Stripe.Checkout.Session;
        await handleCheckoutCompleted(supabase, session);
        break;
      }

      case "customer.subscription.updated": {
        const subscription = event.data.object as Stripe.Subscription;
        await handleSubscriptionUpdated(supabase, subscription);
        break;
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        await handleSubscriptionDeleted(supabase, subscription);
        break;
      }

      case "invoice.payment_succeeded": {
        const invoice = event.data.object as Stripe.Invoice;
        await handlePaymentSucceeded(supabase, invoice);
        break;
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        await handlePaymentFailed(supabase, invoice);
        break;
      }

      default:
        console.log(`Unhandled event type: ${event.type}`);
    }

    return new Response(JSON.stringify({ received: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Webhook error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});

async function handleCheckoutCompleted(supabase: any, session: Stripe.Checkout.Session) {
  // One-time video-credit top-ups use mode: "payment" and carry a
  // purchase_type marker. Route them to a dedicated, idempotent grant path —
  // they have no subscription to sync.
  if (session.mode === "payment" && session.metadata?.purchase_type === "video_credits") {
    await handleCreditPurchase(supabase, session);
    return;
  }

  const userId = session.metadata?.supabase_user_id;

  if (!userId) {
    console.error("No user ID in checkout session metadata");
    return;
  }

  const subscription = session.subscription as string;
  const customer = session.customer as string;

  // Get subscription details
  const stripeSubscription = await stripe.subscriptions.retrieve(subscription);
  const priceId = stripeSubscription.items.data[0]?.price.id;

  // Derive the tier from the price actually paid, falling back to metadata only
  // when the price can't be mapped. The previous `metadata?.tier || "elite"`
  // silently granted a paid tier to any subscription session created outside
  // create-checkout (Payment Link, Stripe dashboard, legacy session), since
  // those carry no tier metadata at all.
  const resolvedTier = await resolveTierFromSubscription(stripeSubscription);
  const metadataTier = session.metadata?.tier?.toLowerCase();

  if (resolvedTier && metadataTier && resolvedTier !== metadataTier) {
    console.warn(
      `Tier mismatch on session ${session.id}: metadata="${metadataTier}" but the ` +
        `purchased price resolves to "${resolvedTier}". Using the purchased price.`,
    );
  }

  // create-checkout only writes metadata.tier after verifying it matches the
  // configured price, so it is a safe second choice — an unmapped guess is not.
  const tier = resolvedTier ?? (metadataTier && PAID_TIERS.has(metadataTier) ? metadataTier : null);

  if (!tier) {
    console.error(
      `Cannot determine tier for session ${session.id} (subscription ${subscription}); ` +
        `refusing to grant access. Set metadata.tier on the Stripe product.`,
    );
    return;
  }

  // Create or update subscription record
  const { error } = await supabase
    .from("user_subscriptions")
    .upsert({
      user_id: userId,
      subscription_tier: tier,
      subscription_source: "stripe_subscription",
      status: "active",
      stripe_customer_id: customer,
      stripe_subscription_id: subscription,
      stripe_price_id: priceId,
      current_period_start: new Date(stripeSubscription.current_period_start * 1000).toISOString(),
      current_period_end: new Date(stripeSubscription.current_period_end * 1000).toISOString(),
      cancel_at_period_end: stripeSubscription.cancel_at_period_end,
    }, {
      onConflict: "user_id,status"
    });

  if (error) {
    console.error("Error creating subscription:", error);
    return;
  }

  // Sync role
  await supabase.rpc("sync_subscription_to_role", {
    p_user_id: userId,
    p_tier: tier,
    p_action: "grant"
  });

  // Update token allocation
  await supabase.rpc("reset_monthly_token_allocation", {
    p_user_id: userId
  });

  console.log(`Subscription created for user ${userId}`);
}

// Grant purchased video credits for a completed one-time checkout. Idempotent:
// the credit_purchases row (PK = Stripe session id) is inserted first, and the
// grant only runs when that insert actually created the row, so Stripe's at-least-once
// webhook delivery can never double-credit a user.
async function handleCreditPurchase(supabase: any, session: Stripe.Checkout.Session) {
  const userId = session.metadata?.supabase_user_id;
  const credits = parseInt(session.metadata?.credits ?? "0", 10);

  if (!userId || !Number.isFinite(credits) || credits <= 0) {
    console.error("Credit purchase missing user id or valid credits in metadata", {
      sessionId: session.id,
    });
    return;
  }

  if (session.payment_status !== "paid") {
    console.log(`Credit purchase ${session.id} not paid yet (${session.payment_status}); skipping.`);
    return;
  }

  // Never let metadata alone decide the entitlement: re-derive it from the money
  // actually captured. Checkout sessions are created with no tax, no discounts
  // and quantity 1, so amount_total must equal the catalogue price exactly.
  if (session.currency !== "usd" || !isValidPurchaseAmount(credits, session.amount_total ?? -1)) {
    console.error("Credit purchase rejected: credits do not match the amount paid", {
      sessionId: session.id,
      credits,
      amountTotal: session.amount_total,
      currency: session.currency,
    });
    return;
  }

  // Record the purchase and grant the credits in ONE transaction. Returns false
  // when this session was already processed (duplicate webhook delivery). If the
  // grant fails, the RPC rolls back the ledger row too, so a Stripe retry can
  // recover — we surface the error (non-2xx) so Stripe knows to retry.
  const { data: granted, error: grantError } = await supabase.rpc(
    "record_credit_purchase_and_grant",
    {
      p_session_id: session.id,
      p_user_id: userId,
      p_credits: credits,
      p_amount: session.amount_total,
      p_currency: session.currency,
    },
  );

  if (grantError) {
    // Throw so the outer handler returns 500 and Stripe retries the delivery.
    throw new Error(`Failed to grant credits for session ${session.id}: ${grantError.message}`);
  }

  if (granted === false) {
    console.log(`Credit purchase ${session.id} already processed; skipping grant.`);
    return;
  }

  console.log(`Granted ${credits} video credits to user ${userId} (session ${session.id})`);
}

async function handleSubscriptionUpdated(supabase: any, subscription: Stripe.Subscription) {
  const customerId = subscription.customer as string;

  // Get user by customer ID
  const { data: subRecord } = await supabase
    .from("user_subscriptions")
    .select("user_id, subscription_tier")
    .eq("stripe_customer_id", customerId)
    .eq("stripe_subscription_id", subscription.id)
    .single();

  if (!subRecord) {
    console.error("Subscription record not found");
    return;
  }

  const priceId = subscription.items.data[0]?.price.id;

  // Resolve the tier for the new price so plan changes (upgrade/downgrade via
  // the Stripe portal) re-sync roles, not just the price ID.
  const newTier = await resolveTierFromSubscription(subscription);
  const oldTier = subRecord.subscription_tier;
  const tierChanged = newTier != null && newTier !== oldTier;

  // Map Stripe status to our internal status. Only a hard "canceled" revokes
  // access; "past_due" keeps the role during Stripe's grace/retry window.
  const mappedStatus =
    subscription.status === "active" || subscription.status === "trialing"
      ? "active"
      : subscription.status === "past_due"
      ? "past_due"
      : "canceled";

  // Update subscription record
  await supabase
    .from("user_subscriptions")
    .update({
      status: mappedStatus,
      subscription_tier: newTier ?? oldTier,
      stripe_price_id: priceId,
      current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
      current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
      cancel_at_period_end: subscription.cancel_at_period_end,
      canceled_at: subscription.canceled_at ? new Date(subscription.canceled_at * 1000).toISOString() : null,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", subRecord.user_id)
    .eq("stripe_subscription_id", subscription.id);

  if (mappedStatus === "canceled") {
    // Subscription ended/canceled outright — revoke access now rather than
    // waiting for a possibly-delayed customer.subscription.deleted event.
    if (oldTier) {
      await supabase.rpc("sync_subscription_to_role", {
        p_user_id: subRecord.user_id,
        p_tier: oldTier,
        p_action: "revoke",
      });
    }
    console.log(`Subscription canceled (via update) for user ${subRecord.user_id}`);
  } else if (tierChanged) {
    // Re-sync roles when the plan tier actually changed (e.g. Beast -> Elite
    // downgrade or Elite -> Beast upgrade initiated from the customer portal).
    if (oldTier) {
      await supabase.rpc("sync_subscription_to_role", {
        p_user_id: subRecord.user_id,
        p_tier: oldTier,
        p_action: "revoke",
      });
    }
    await supabase.rpc("sync_subscription_to_role", {
      p_user_id: subRecord.user_id,
      p_tier: newTier,
      p_action: "grant",
    });
    console.log(`Tier changed for user ${subRecord.user_id}: ${oldTier} -> ${newTier}`);
  }

  // Update token allocation if status changed
  if (mappedStatus === "active") {
    await supabase.rpc("reset_monthly_token_allocation", {
      p_user_id: subRecord.user_id
    });
  }
}

// Recognized paid tiers. Kept in lockstep with sync_subscription_to_role,
// which only grants roles for these values — anything else maps to basic.
const PAID_TIERS = new Set(["elite", "beast"]);

// Resolve the internal tier name for a subscription's active price.
// Prefers the Stripe product's `metadata.tier`, then falls back to matching
// the product name (e.g. "Revven Beast" -> "beast"). Returns null (so callers
// keep the existing tier) rather than ever resolving to an unrecognized value,
// which would otherwise silently downgrade a paying user to basic.
//
// CONFIGURATION REQUIREMENT: For reliable tier resolution, each Stripe product
// should carry metadata.tier = "elite" or "beast". Without that, this function
// falls back to matching the product name; if neither "elite" nor "beast" appears
// in the name, tier resolution fails and the existing tier is preserved.
// Set metadata via Stripe Dashboard → Products → [product] → Metadata.
async function resolveTierFromSubscription(
  subscription: Stripe.Subscription
): Promise<string | null> {
  try {
    const price = subscription.items.data[0]?.price;
    if (!price) {
      console.warn(
        `[stripe-webhook] resolveTierFromSubscription: no price on subscription ${subscription.id}`
      );
      return null;
    }

    const productRef = price.product;
    const product =
      typeof productRef === "string"
        ? await stripe.products.retrieve(productRef)
        : (productRef as Stripe.Product);

    if (!product || ("deleted" in product && product.deleted)) {
      console.warn(
        `[stripe-webhook] resolveTierFromSubscription: product missing or deleted ` +
        `for subscription ${subscription.id} price ${price.id}`
      );
      return null;
    }

    const p = product as Stripe.Product;
    const metaTier = p.metadata?.tier?.toLowerCase();
    if (metaTier) {
      if (PAID_TIERS.has(metaTier)) {
        return metaTier;
      }
      // Metadata exists but value is unrecognized — log clearly so it's visible
      // in Edge Function logs without needing to watch a full checkout flow.
      console.warn(
        `[stripe-webhook] resolveTierFromSubscription: product "${p.name}" (${p.id}) ` +
        `has metadata.tier="${metaTier}" which is not in PAID_TIERS (${[...PAID_TIERS].join(", ")}). ` +
        `Update the product's metadata.tier in the Stripe Dashboard.`
      );
    } else {
      // No metadata.tier — fall back to name matching and warn so the gap is visible.
      const name = (p.name || "").toLowerCase();
      if (name.includes("beast")) return "beast";
      if (name.includes("elite")) return "elite";

      console.warn(
        `[stripe-webhook] resolveTierFromSubscription: product "${p.name}" (${p.id}) ` +
        `has no metadata.tier and its name doesn't contain "elite" or "beast". ` +
        `Add metadata.tier = "elite" or "beast" in the Stripe Dashboard → Products → Metadata.`
      );
    }
  } catch (err) {
    console.error("[stripe-webhook] resolveTierFromSubscription failed:", err);
  }
  // Unknown/unrecognized — do not guess; let the caller keep the current tier.
  return null;
}

async function handleSubscriptionDeleted(supabase: any, subscription: Stripe.Subscription) {
  const customerId = subscription.customer as string;

  // Get user by customer ID
  const { data: subRecord } = await supabase
    .from("user_subscriptions")
    .select("user_id, subscription_tier")
    .eq("stripe_customer_id", customerId)
    .eq("stripe_subscription_id", subscription.id)
    .single();

  if (!subRecord) {
    console.error("Subscription record not found");
    return;
  }

  // Update subscription status
  await supabase
    .from("user_subscriptions")
    .update({
      status: "canceled",
      canceled_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", subRecord.user_id)
    .eq("stripe_subscription_id", subscription.id);

  // Revoke role
  await supabase.rpc("sync_subscription_to_role", {
    p_user_id: subRecord.user_id,
    p_tier: subRecord.subscription_tier,
    p_action: "revoke"
  });

  // Reset to basic tier token allocation
  await supabase.rpc("reset_monthly_token_allocation", {
    p_user_id: subRecord.user_id
  });

  console.log(`Subscription canceled for user ${subRecord.user_id}`);
}

async function handlePaymentSucceeded(supabase: any, invoice: Stripe.Invoice) {
  const subscriptionId = invoice.subscription as string;
  if (!subscriptionId) return;

  const { data: subRecord } = await supabase
    .from("user_subscriptions")
    .select("user_id")
    .eq("stripe_subscription_id", subscriptionId)
    .single();

  if (subRecord) {
    // Ensure subscription is active
    await supabase
      .from("user_subscriptions")
      .update({
        status: "active",
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", subRecord.user_id)
      .eq("stripe_subscription_id", subscriptionId);
  }
}

async function handlePaymentFailed(supabase: any, invoice: Stripe.Invoice) {
  const subscriptionId = invoice.subscription as string;
  if (!subscriptionId) return;

  const { data: subRecord } = await supabase
    .from("user_subscriptions")
    .select("user_id")
    .eq("stripe_subscription_id", subscriptionId)
    .single();

  if (subRecord) {
    // Update to past_due status
    await supabase
      .from("user_subscriptions")
      .update({
        status: "past_due",
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", subRecord.user_id)
      .eq("stripe_subscription_id", subscriptionId);
  }
}
