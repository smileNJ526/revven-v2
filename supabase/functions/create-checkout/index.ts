import Stripe from "npm:stripe@14.21.0";
import { createClient } from "npm:@supabase/supabase-js@2.58.0";
import {
  type BillingInterval,
  EXISTING_SUBSCRIPTION_STATUSES,
  isBillingInterval,
  lookupPrice,
  priceCatalog,
  priceIdFor,
} from "../_shared/billing-prices.ts";
import { SUBSCRIPTIONS_PAUSED_ERROR, subscriptionsPaused } from "../_shared/subscriptions.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// ---------------------------------------------------------------------------
// Startup config validation — log warnings immediately so Edge Function logs
// surface misconfiguration without needing to trigger a checkout attempt.
// ---------------------------------------------------------------------------
(function validateConfig() {
  const required: Record<string, string | undefined> = {
    STRIPE_SECRET_KEY:    Deno.env.get("STRIPE_SECRET_KEY"),
    STRIPE_PRICE_ID_ELITE: Deno.env.get("STRIPE_PRICE_ID_ELITE"),
    STRIPE_PRICE_ID_BEAST: Deno.env.get("STRIPE_PRICE_ID_BEAST"),
    SUPABASE_URL:          Deno.env.get("SUPABASE_URL"),
    SUPABASE_ANON_KEY:     Deno.env.get("SUPABASE_ANON_KEY"),
    SUPABASE_SERVICE_ROLE_KEY: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
  };

  const missing = Object.entries(required)
    .filter(([, v]) => !v)
    .map(([k]) => k);

  if (missing.length > 0) {
    console.warn(
      `[create-checkout] MISSING REQUIRED CONFIG: ${missing.join(", ")}. ` +
      "Set these as Supabase function secrets — see README or docs/payment-system."
    );
  } else {
    const eliteId = Deno.env.get("STRIPE_PRICE_ID_ELITE")!;
    const beastId = Deno.env.get("STRIPE_PRICE_ID_BEAST")!;
    console.log(
      `[create-checkout] Config OK. ` +
      `ELITE price=${eliteId.substring(0, 16)}... BEAST price=${beastId.substring(0, 16)}...`
    );
  }
})();

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
  apiVersion: "2023-10-16",
});

// Recognized paid tiers. Kept in lockstep with stripe-webhook /
// sync_subscription_to_role, which only grant roles for these values.
const PAID_TIERS = new Set(["elite", "beast"]);

/**
 * Resolve the Stripe price id for a tier + billing interval.
 *
 * A client-supplied `price_id` is honoured ONLY when it matches one of the
 * configured prices. Previously any price id was accepted verbatim, which let a
 * caller subscribe themselves to an arbitrary (e.g. $0 or another tenant's)
 * price — `lookupPrice` is the allowlist that closes that hole.
 */
function resolvePriceId(
  tier: string,
  interval: BillingInterval,
  explicitPriceId?: string,
): { priceId: string | null; rejected?: true } {
  if (explicitPriceId) {
    const known = lookupPrice(explicitPriceId);
    // The price must be one of ours AND must match the tier/interval the
    // caller asked for. Without the second half, a caller could pay an Elite
    // price while `metadata.tier` claimed Beast — charge and entitlement would
    // diverge.
    if (!known || known.tier !== tier || known.interval !== interval) {
      return { priceId: null, rejected: true };
    }
    return { priceId: explicitPriceId };
  }
  if (tier === "elite" || tier === "beast") {
    return { priceId: priceIdFor(tier, interval) };
  }
  return { priceId: null };
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // ---------------------------------------------------------------------------
  // GET /create-checkout → config diagnostic. Requires an authenticated caller:
  // this function runs with verify_jwt = false, so without a check here any
  // anonymous caller could enumerate which secrets are configured and read
  // Stripe price-id prefixes. Returns booleans only — never key values.
  // ---------------------------------------------------------------------------
  if (req.method === "GET") {
    const diagAuthHeader = req.headers.get("Authorization");
    if (!diagAuthHeader?.startsWith("Bearer ")) {
      return jsonResponse({ error: "Unauthorized: missing bearer token" }, 401);
    }
    const diagClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: diagAuthHeader } }, auth: { persistSession: false } }
    );
    const { data: { user: diagUser }, error: diagError } = await diagClient.auth.getUser();
    if (diagError || !diagUser) {
      return jsonResponse({ error: "Unauthorized: invalid token" }, 401);
    }

    const prices: Record<string, unknown> = {};
    for (const entry of priceCatalog()) {
      prices[entry.envVar] = entry.priceId
        ? { configured: true, prefix: entry.priceId.substring(0, 16) + "…" }
        : { configured: false };
    }
    return jsonResponse({
      config: {
        STRIPE_SECRET_KEY:        Boolean(Deno.env.get("STRIPE_SECRET_KEY")),
        SUPABASE_URL:             Boolean(Deno.env.get("SUPABASE_URL")),
        SUPABASE_ANON_KEY:        Boolean(Deno.env.get("SUPABASE_ANON_KEY")),
        SUPABASE_SERVICE_ROLE_KEY: Boolean(Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")),
      },
      // Per tier/interval price configuration. Annual entries are optional —
      // an unconfigured one simply hides annual billing for that tier.
      prices,
      tiers: [...PAID_TIERS],
    });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return jsonResponse({ error: "Unauthorized: missing bearer token" }, 401);
    }

    // Identify the caller with their own JWT (anon key + forwarded auth header).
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

    if (await subscriptionsPaused(supabaseClient)) {
      return jsonResponse(SUBSCRIPTIONS_PAUSED_ERROR, 403);
    }

    const {
      tier: rawTier,
      interval: rawInterval,
      price_id: explicitPriceId,
      success_url,
      cancel_url,
    } = (await req.json().catch(() => ({}))) as {
      tier?: string;
      interval?: string;
      price_id?: string;
      success_url?: string;
      cancel_url?: string;
    };

    const tier = (rawTier || "").toLowerCase();
    if (!PAID_TIERS.has(tier)) {
      return jsonResponse(
        { error: `Invalid tier "${rawTier}". Expected one of: ${[...PAID_TIERS].join(", ")}` },
        400
      );
    }

    // Defaults to monthly so existing callers that send no interval are unaffected.
    const normalizedInterval = (rawInterval || "monthly").toLowerCase();
    if (!isBillingInterval(normalizedInterval)) {
      return jsonResponse(
        { error: `Invalid interval "${rawInterval}". Expected monthly or annual.` },
        400
      );
    }
    const interval: BillingInterval = normalizedInterval;

    const resolution = resolvePriceId(tier, interval, explicitPriceId);

    if (resolution.rejected) {
      // Someone sent a price id we don't recognise. Never pass it through to
      // Stripe — that would let a caller pick their own price.
      console.warn(
        `[create-checkout] Rejected unrecognised price_id from user=${user.id}. ` +
        `Only prices configured via STRIPE_PRICE_ID_* are accepted.`
      );
      return jsonResponse({ error: "That plan isn't available." }, 400);
    }

    const priceId = resolution.priceId;
    if (!priceId) {
      const envVar = `STRIPE_PRICE_ID_${tier.toUpperCase()}${interval === "annual" ? "_ANNUAL" : ""}`;
      // Log clearly so it shows up in Edge Function logs under the function name.
      console.error(
        `[create-checkout] No Stripe price configured for tier "${tier}" (${interval}). ` +
        `Set ${envVar} as a Supabase function secret ` +
        `(Supabase Dashboard → Edge Functions → Secrets).`
      );
      return jsonResponse(
        {
          error: interval === "annual"
            ? `Annual billing isn't available for the ${tier} plan yet.`
            : `No Stripe price configured for tier "${tier}". ` +
              `Contact support or try again later.`,
          config_issue: true,
        },
        500
      );
    }

    // Service-role client for reading the (RLS-protected) subscription record.
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );

    // Block duplicate subscriptions. This deliberately includes `past_due`: a
    // failed card leaves a LIVE Stripe subscription behind, so checking out
    // again would bill the customer twice instead of fixing their payment.
    const { data: existingSub } = await supabaseAdmin
      .from("user_subscriptions")
      .select("id, stripe_customer_id, status")
      .eq("user_id", user.id)
      .in("status", [...EXISTING_SUBSCRIPTION_STATUSES])
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    // A second Checkout session would create a SECOND Stripe subscription.
    // Existing subscribers change plans through `change-subscription` instead,
    // which updates the subscription they already have.
    if (existingSub) {
      return jsonResponse(
        {
          error:
            existingSub.status === "past_due"
              ? "Your last payment didn't go through. Update your payment method on the " +
                "billing page — starting a new plan would charge you twice."
              : "You already have an active subscription. Change your plan from the billing page.",
          has_active_subscription: true,
        },
        400
      );
    }

    // Reuse an existing Stripe customer (from any prior subscription record) so
    // the same person isn't duplicated in Stripe.
    let customerId: string | undefined;
    const { data: priorSub } = await supabaseAdmin
      .from("user_subscriptions")
      .select("stripe_customer_id")
      .eq("user_id", user.id)
      .not("stripe_customer_id", "is", null)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (priorSub?.stripe_customer_id) {
      customerId = priorSub.stripe_customer_id;
    } else if (user.email) {
      const existingCustomers = await stripe.customers.list({ email: user.email, limit: 1 });
      customerId = existingCustomers.data[0]?.id;
    }

    const origin = req.headers.get("origin") || Deno.env.get("SITE_URL") || "";
    const successUrl =
      success_url || `${origin}/v2/billing?checkout=success&session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = cancel_url || `${origin}/v2/billing?checkout=canceled`;

    // metadata.tier + metadata.supabase_user_id let stripe-webhook grant the
    // right role on checkout.session.completed. Mirror them onto the
    // subscription so subscription.updated/deleted events can resolve them too.
    const metadata = { tier, supabase_user_id: user.id };

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: successUrl,
      cancel_url: cancelUrl,
      allow_promotion_codes: true,
      ...(customerId ? { customer: customerId } : { customer_email: user.email ?? undefined }),
      metadata,
      subscription_data: { metadata },
    });

    console.log(
      `[create-checkout] Session created for user=${user.id} tier=${tier} price=${priceId}`
    );
    return jsonResponse({ url: session.url, session_id: session.id });
  } catch (error) {
    console.error("[create-checkout] Unexpected error:", error);
    return jsonResponse(
      { error: error instanceof Error ? error.message : "Unknown error" },
      500
    );
  }
});
