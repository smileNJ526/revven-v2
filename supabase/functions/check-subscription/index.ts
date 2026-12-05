import Stripe from "npm:stripe@14.21.0";
import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
  apiVersion: "2023-10-16",
});

const PAID_TIERS = new Set(["elite", "beast"]);

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

// Resolve the internal tier name from a subscription's price/product, matching
// the logic in stripe-webhook so the two never disagree.
async function resolveTierFromSubscription(
  subscription: Stripe.Subscription
): Promise<string | null> {
  try {
    const price = subscription.items.data[0]?.price;
    if (!price) return null;
    const productRef = price.product;
    const product =
      typeof productRef === "string"
        ? await stripe.products.retrieve(productRef)
        : (productRef as Stripe.Product);
    if (product && !("deleted" in product && product.deleted)) {
      const metaTier = (product as Stripe.Product).metadata?.tier?.toLowerCase();
      if (metaTier && PAID_TIERS.has(metaTier)) return metaTier;
      const name = ((product as Stripe.Product).name || "").toLowerCase();
      if (name.includes("beast")) return "beast";
      if (name.includes("elite")) return "elite";
    }
  } catch (err) {
    console.error("Failed to resolve tier from subscription:", err);
  }
  return null;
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
      { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false } }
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
      { auth: { persistSession: false } }
    );

    const { data: subRecord } = await supabaseAdmin
      .from("user_subscriptions")
      .select("*")
      .eq("user_id", user.id)
      .eq("status", "active")
      .maybeSingle();

    if (!subRecord) {
      return jsonResponse({
        subscribed: false,
        tier: "basic",
        status: "inactive",
      });
    }

    // Reconcile with Stripe when we have a live subscription id, so the UI
    // reflects portal-driven changes even before the webhook lands.
    let tier = subRecord.subscription_tier as string;
    let status = subRecord.status as string;
    let cancelAtPeriodEnd = subRecord.cancel_at_period_end as boolean;
    let currentPeriodEnd = subRecord.current_period_end as string | null;

    if (subRecord.stripe_subscription_id) {
      try {
        const stripeSub = await stripe.subscriptions.retrieve(
          subRecord.stripe_subscription_id
        );
        const resolvedTier = await resolveTierFromSubscription(stripeSub);
        if (resolvedTier) tier = resolvedTier;
        status =
          stripeSub.status === "active" || stripeSub.status === "trialing"
            ? "active"
            : stripeSub.status === "past_due"
            ? "past_due"
            : "canceled";
        cancelAtPeriodEnd = stripeSub.cancel_at_period_end;
        currentPeriodEnd = new Date(stripeSub.current_period_end * 1000).toISOString();
      } catch (err) {
        console.error("Failed to reconcile with Stripe, using DB record:", err);
      }
    }

    return jsonResponse({
      subscribed: status === "active",
      tier,
      status,
      cancel_at_period_end: cancelAtPeriodEnd,
      current_period_end: currentPeriodEnd,
      subscription_source: subRecord.subscription_source,
    });
  } catch (error) {
    console.error("check-subscription error:", error);
    return jsonResponse(
      { error: error instanceof Error ? error.message : "Unknown error" },
      500
    );
  }
});
