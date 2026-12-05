import Stripe from "npm:stripe@14.21.0";
import { createClient } from "npm:@supabase/supabase-js@2.58.0";
import { resolvePurchase } from "../_shared/credit-pricing.ts";
import { SUBSCRIPTIONS_PAUSED_ERROR, subscriptionsPaused } from "../_shared/subscriptions.ts";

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

// Find-or-create the single "Video Credits" Stripe product used for one-time
// top-up purchases. Cached per function instance to avoid an API call per checkout.
let cachedProductId: string | null = null;
async function getCreditsProductId(): Promise<string> {
  if (cachedProductId) return cachedProductId;
  try {
    const found = await stripe.products.search({
      query: "active:'true' AND metadata['app_product']:'video_credits'",
    });
    if (found.data[0]) {
      cachedProductId = found.data[0].id;
      return cachedProductId;
    }
  } catch (err) {
    console.warn("[create-credit-checkout] product search unavailable, will create:", err);
  }
  const product = await stripe.products.create({
    name: "Video Credits",
    description: "One-time top-up of video generation credits.",
    metadata: { app_product: "video_credits" },
  });
  cachedProductId = product.id;
  return cachedProductId;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  if (!Deno.env.get("STRIPE_SECRET_KEY")) {
    console.error("[create-credit-checkout] STRIPE_SECRET_KEY is not configured.");
    return jsonResponse({ error: "Payments are not configured yet. Contact support." }, 500);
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

    if (await subscriptionsPaused(supabaseClient)) {
      return jsonResponse(SUBSCRIPTIONS_PAUSED_ERROR, 403);
    }

    const { pack, credits, success_url, cancel_url } = (await req.json().catch(() => ({}))) as {
      pack?: string;
      credits?: number;
      success_url?: string;
      cancel_url?: string;
    };

    // Beast/admin have unlimited video — block a pointless purchase.
    const { data: roles } = await supabaseClient
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .in("role", ["admin", "beast"]);
    if (roles && roles.length > 0) {
      return jsonResponse(
        { error: "Your plan already includes unlimited video — no credits needed." },
        400,
      );
    }

    // Server-authoritative price. Never trust a client-provided amount.
    let purchase: { credits: number; amountCents: number; label: string };
    try {
      purchase = resolvePurchase({ pack, credits });
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : "Invalid purchase" },
        400,
      );
    }

    const productId = await getCreditsProductId();

    // Reuse an existing Stripe customer so purchases attach to the same person.
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } },
    );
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
      const existing = await stripe.customers.list({ email: user.email, limit: 1 });
      customerId = existing.data[0]?.id;
    }

    const origin = req.headers.get("origin") || Deno.env.get("SITE_URL") || "";
    const successUrl =
      success_url || `${origin}/?credits=success&session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = cancel_url || `${origin}/?credits=canceled`;

    // metadata drives the webhook grant. purchase_type distinguishes this
    // one-time credit purchase from subscription checkouts.
    const metadata = {
      purchase_type: "video_credits",
      credits: String(purchase.credits),
      supabase_user_id: user.id,
    };

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [
        {
          price_data: {
            currency: "usd",
            unit_amount: purchase.amountCents,
            product: productId,
          },
          quantity: 1,
        },
      ],
      success_url: successUrl,
      cancel_url: cancelUrl,
      metadata,
      payment_intent_data: {
        metadata,
        description: `Video credits top-up — ${purchase.label}`,
      },
      ...(customerId ? { customer: customerId } : { customer_email: user.email ?? undefined }),
    });

    console.log(
      `[create-credit-checkout] Session for user=${user.id} credits=${purchase.credits} amount=${purchase.amountCents}`,
    );
    return jsonResponse({ url: session.url, session_id: session.id });
  } catch (error) {
    console.error("[create-credit-checkout] Unexpected error:", error);
    return jsonResponse(
      { error: error instanceof Error ? error.message : "Unknown error" },
      500,
    );
  }
});
