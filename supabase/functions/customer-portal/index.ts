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
      { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false } }
    );

    const {
      data: { user },
      error: userError,
    } = await supabaseClient.auth.getUser();

    if (userError || !user) {
      return jsonResponse({ error: "Unauthorized: invalid token" }, 401);
    }

    const { return_url } = (await req.json().catch(() => ({}))) as { return_url?: string };

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );

    // Prefer the customer tied to the active subscription, then fall back to any
    // prior record (e.g. a canceled subscription the user wants to resubscribe).
    const { data: subRecord } = await supabaseAdmin
      .from("user_subscriptions")
      .select("stripe_customer_id, status, updated_at")
      .eq("user_id", user.id)
      .not("stripe_customer_id", "is", null)
      .order("status", { ascending: true }) // 'active' sorts before 'canceled'
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    let customerId = subRecord?.stripe_customer_id as string | undefined;

    // Last resort: look the customer up in Stripe by email.
    if (!customerId && user.email) {
      const existingCustomers = await stripe.customers.list({ email: user.email, limit: 1 });
      customerId = existingCustomers.data[0]?.id;
    }

    if (!customerId) {
      return jsonResponse(
        { error: "No Stripe customer found for this account. Start a subscription first." },
        404
      );
    }

    const origin = req.headers.get("origin") || Deno.env.get("SITE_URL") || "";
    const returnUrl = return_url || `${origin}/v2/billing`;

    const portalSession = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: returnUrl,
    });

    return jsonResponse({ url: portalSession.url });
  } catch (error) {
    console.error("customer-portal error:", error);
    return jsonResponse(
      { error: error instanceof Error ? error.message : "Unknown error" },
      500
    );
  }
});
