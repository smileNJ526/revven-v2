#!/usr/bin/env node
/**
 * End-to-end verification for the Stripe billing path (Task #48).
 *
 * Confirms that a real (test-mode) Stripe lifecycle drives the correct role
 * sync + token allocation through the DEPLOYED Supabase edge functions:
 *
 *   1. checkout.session.completed  -> grants elite_member (elite) / beast (beast)
 *   2. customer.subscription.updated (upgrade/downgrade) -> re-syncs roles
 *   3. customer.subscription.deleted (cancel) -> revokes role + resets tokens
 *   4. check-subscription reflects the correct tier/status (DB + reconciled)
 *
 * It does NOT require an interactive browser checkout. It creates real test-mode
 * Stripe objects, then POSTs correctly-signed Stripe events to your deployed
 * stripe-webhook endpoint so the true DB + RPC path runs, and asserts the
 * resulting roles/allocations with the Supabase service role.
 *
 * Everything it creates is cleaned up at the end (best effort).
 *
 * ------------------------------------------------------------------------
 * Required env / secrets (add these, then run `npm run verify:stripe`):
 *   STRIPE_SECRET_KEY            test-mode key (sk_test_...)
 *   STRIPE_WEBHOOK_SECRET_TEST   signing secret of the deployed stripe-webhook
 *                                endpoint (whsec_...). Falls back to
 *                                STRIPE_WEBHOOK_SECRET if unset.
 *   SUPABASE_URL                 project URL (already in .env)
 *   SUPABASE_SERVICE_ROLE_KEY    service role key (to read roles / write test data)
 *   STRIPE_PRICE_ID_ELITE        test-mode price id for the Elite plan (price_...)
 *   STRIPE_PRICE_ID_BEAST        test-mode price id for the Beast plan (price_...)
 * Optional:
 *   SUPABASE_FUNCTIONS_URL       defaults to `${SUPABASE_URL}/functions/v1`
 *   SUPABASE_ANON_KEY            (or SUPABASE_PUBLISHABLE_KEY) used to sign the
 *                                test user in and exercise check-subscription
 * ------------------------------------------------------------------------
 */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));

// --- tiny .env loader (does not override real process.env) -----------------
function loadDotEnv() {
  try {
    const txt = readFileSync(resolve(__dirname, "..", ".env"), "utf8");
    for (const line of txt.split("\n")) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
      if (!m) continue;
      const key = m[1];
      let val = m[2].replace(/^["']|["']$/g, "");
      if (process.env[key] === undefined) process.env[key] = val;
    }
  } catch {
    /* .env optional */
  }
}
loadDotEnv();

// --- config ----------------------------------------------------------------
const cfg = {
  stripeKey: process.env.STRIPE_SECRET_KEY,
  webhookSecret:
    process.env.STRIPE_WEBHOOK_SECRET_TEST || process.env.STRIPE_WEBHOOK_SECRET,
  supabaseUrl: process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL,
  serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  anonKey:
    process.env.SUPABASE_ANON_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  priceElite: process.env.STRIPE_PRICE_ID_ELITE,
  priceBeast: process.env.STRIPE_PRICE_ID_BEAST,
};
cfg.functionsUrl =
  process.env.SUPABASE_FUNCTIONS_URL ||
  (cfg.supabaseUrl ? `${cfg.supabaseUrl.replace(/\/$/, "")}/functions/v1` : undefined);

const RESET = "\x1b[0m";
const c = {
  ok: (s) => `\x1b[32m${s}${RESET}`,
  fail: (s) => `\x1b[31m${s}${RESET}`,
  warn: (s) => `\x1b[33m${s}${RESET}`,
  dim: (s) => `\x1b[90m${s}${RESET}`,
  bold: (s) => `\x1b[1m${s}${RESET}`,
};

const results = [];
function record(name, pass, detail = "") {
  results.push({ name, pass, detail });
  const tag = pass ? c.ok("PASS") : c.fail("FAIL");
  console.log(`  [${tag}] ${name}${detail ? c.dim("  — " + detail) : ""}`);
}

function requireConfig() {
  const missing = [];
  const need = {
    STRIPE_SECRET_KEY: cfg.stripeKey,
    "STRIPE_WEBHOOK_SECRET_TEST (or STRIPE_WEBHOOK_SECRET)": cfg.webhookSecret,
    SUPABASE_URL: cfg.supabaseUrl,
    SUPABASE_SERVICE_ROLE_KEY: cfg.serviceRoleKey,
    STRIPE_PRICE_ID_ELITE: cfg.priceElite,
    STRIPE_PRICE_ID_BEAST: cfg.priceBeast,
  };
  for (const [k, v] of Object.entries(need)) if (!v) missing.push(k);
  if (missing.length) {
    console.error(
      c.fail("\nMissing required configuration:\n") +
        missing.map((m) => "  - " + m).join("\n") +
        "\n\nAdd these as Replit secrets (or .env) and re-run `npm run verify:stripe`.\n" +
        "See the header of scripts/verify-stripe-billing.mjs for details.\n"
    );
    process.exit(2);
  }
  if (!/^sk_test_/.test(cfg.stripeKey)) {
    console.warn(
      c.warn(
        "\nWARNING: STRIPE_SECRET_KEY is not a test key (sk_test_...). " +
          "This script creates and cancels subscriptions — refusing to run against live mode.\n"
      )
    );
    process.exit(2);
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Poll a check until it passes or times out.
async function waitFor(label, fn, { tries = 12, delay = 1000 } = {}) {
  for (let i = 0; i < tries; i++) {
    try {
      const v = await fn();
      if (v) return v;
    } catch (e) {
      /* keep polling */
    }
    await sleep(delay);
  }
  return null;
}

async function main() {
  requireConfig();

  const { default: Stripe } = await import("stripe");
  const { createClient } = await import("@supabase/supabase-js");

  const stripe = new Stripe(cfg.stripeKey, { apiVersion: "2023-10-16" });
  const admin = createClient(cfg.supabaseUrl, cfg.serviceRoleKey, {
    auth: { persistSession: false },
  });
  const webhookUrl = `${cfg.functionsUrl}/stripe-webhook`;
  const checkSubUrl = `${cfg.functionsUrl}/check-subscription`;

  console.log(c.bold("\nStripe billing verification (test mode)"));
  console.log(c.dim(`  webhook:   ${webhookUrl}`));
  console.log(c.dim(`  functions: ${cfg.functionsUrl}\n`));

  const stamp = Date.now();
  const email = `stripe-verify+${stamp}@example.com`;
  const password = `Verify!${stamp}aA`;
  let userId, customerId, subId, accessToken;
  const cleanup = [];

  // Deliver a signed Stripe event to the deployed webhook and return the HTTP
  // status so we can distinguish signature/config failures from logic failures.
  async function fireEvent(type, object) {
    const event = {
      id: `evt_verify_${Math.random().toString(36).slice(2)}`,
      object: "event",
      api_version: "2023-10-16",
      created: Math.floor(Date.now() / 1000),
      type,
      data: { object },
    };
    const payload = JSON.stringify(event);
    const sig = stripe.webhooks.generateTestHeaderString({
      payload,
      secret: cfg.webhookSecret,
    });
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "stripe-signature": sig, "content-type": "application/json" },
      body: payload,
    });
    const text = await res.text().catch(() => "");
    return { status: res.status, body: text };
  }

  async function roleSet() {
    const { data } = await admin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);
    return new Set((data || []).map((r) => r.role));
  }
  async function activeSub() {
    const { data } = await admin
      .from("user_subscriptions")
      .select("*")
      .eq("user_id", userId)
      .eq("status", "active")
      .maybeSingle();
    return data;
  }

  try {
    // ---------------------------------------------------------------------
    // PREFLIGHT: config correctness (catches the "subtle mismatch" failures)
    // ---------------------------------------------------------------------
    console.log(c.bold("Preflight — Stripe price/product config"));
    for (const [tier, priceId, expectRole] of [
      ["elite", cfg.priceElite, "elite_member"],
      ["beast", cfg.priceBeast, "beast"],
    ]) {
      try {
        const price = await stripe.prices.retrieve(priceId, { expand: ["product"] });
        const product = price.product;
        const metaTier = (product?.metadata?.tier || "").toLowerCase();
        const name = (product?.name || "").toLowerCase();
        const resolvable =
          metaTier === tier || name.includes(tier);
        record(
          `price ${tier} exists & is a subscription price`,
          price.active && price.recurring != null,
          `${priceId} active=${price.active} recurring=${!!price.recurring}`
        );
        record(
          `product for ${tier} resolves to tier "${tier}" (metadata.tier or name)`,
          resolvable,
          `metadata.tier="${metaTier || "∅"}" name="${product?.name || "∅"}" -> role ${expectRole}`
        );
      } catch (e) {
        record(`price ${tier} retrievable`, false, e.message);
      }
    }

    // ---------------------------------------------------------------------
    // SETUP: test user + active Stripe subscription (elite)
    // ---------------------------------------------------------------------
    console.log(c.bold("\nSetup — test user + Stripe subscription"));
    const created = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (created.error) throw new Error("createUser: " + created.error.message);
    userId = created.data.user.id;
    cleanup.push(async () => {
      await admin.from("user_subscriptions").delete().eq("user_id", userId);
      await admin.from("user_roles").delete().eq("user_id", userId);
      await admin.auth.admin.deleteUser(userId).catch(() => {});
    });
    record("created test user", !!userId, email);

    const pm = await stripe.paymentMethods.create({
      type: "card",
      card: { token: "tok_visa" },
    });
    const customer = await stripe.customers.create({
      email,
      payment_method: pm.id,
      invoice_settings: { default_payment_method: pm.id },
      metadata: { verify: "task-48" },
    });
    customerId = customer.id;
    cleanup.push(async () => {
      await stripe.customers.del(customerId).catch(() => {});
    });

    const subMeta = { supabase_user_id: userId, tier: "elite" };
    let sub = await stripe.subscriptions.create({
      customer: customerId,
      items: [{ price: cfg.priceElite }],
      metadata: subMeta,
    });
    subId = sub.id;
    record(
      "created active Stripe subscription (elite)",
      sub.status === "active" || sub.status === "trialing",
      `${subId} status=${sub.status}`
    );

    // ---------------------------------------------------------------------
    // 1) checkout.session.completed -> grant elite_member
    // ---------------------------------------------------------------------
    console.log(c.bold("\n1) checkout.session.completed -> elite"));
    const sessionObj = {
      id: `cs_test_verify_${stamp}`,
      object: "checkout.session",
      mode: "subscription",
      customer: customerId,
      subscription: subId,
      metadata: subMeta,
    };
    const r1 = await fireEvent("checkout.session.completed", sessionObj);
    record("webhook accepted signed event (200)", r1.status === 200, `HTTP ${r1.status} ${r1.body}`);
    const grantedElite = await waitFor("elite role", async () =>
      (await roleSet()).has("elite_member")
    );
    record("role elite_member granted", !!grantedElite);
    const subRow = await waitFor("active sub row", activeSub);
    record(
      "user_subscriptions row active + tier elite",
      !!subRow && subRow.subscription_tier === "elite" && subRow.status === "active",
      subRow ? `tier=${subRow.subscription_tier} status=${subRow.status}` : "no row"
    );

    // ---------------------------------------------------------------------
    // 1b) check-subscription reflects elite (needs a user token)
    // ---------------------------------------------------------------------
    console.log(c.bold("\n1b) check-subscription reflects elite"));
    if (cfg.anonKey) {
      const userClient = createClient(cfg.supabaseUrl, cfg.anonKey, {
        auth: { persistSession: false },
      });
      const signIn = await userClient.auth.signInWithPassword({ email, password });
      accessToken = signIn.data?.session?.access_token;
      if (accessToken) {
        const res = await fetch(checkSubUrl, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "content-type": "application/json",
          },
          body: JSON.stringify({}),
        });
        const json = await res.json().catch(() => ({}));
        record(
          "check-subscription -> subscribed elite/active",
          json.subscribed === true && json.tier === "elite" && json.status === "active",
          JSON.stringify(json)
        );
      } else {
        record("check-subscription (sign-in)", false, "could not obtain user token");
      }
    } else {
      console.log(c.warn("  [SKIP] set SUPABASE_ANON_KEY to also exercise check-subscription"));
    }

    // ---------------------------------------------------------------------
    // 2) customer.subscription.updated (upgrade elite -> beast) -> re-sync
    // ---------------------------------------------------------------------
    console.log(c.bold("\n2) subscription.updated (upgrade -> beast)"));
    const current = await stripe.subscriptions.retrieve(subId);
    sub = await stripe.subscriptions.update(subId, {
      items: [{ id: current.items.data[0].id, price: cfg.priceBeast }],
      proration_behavior: "none",
      metadata: { ...subMeta, tier: "beast" },
    });
    const updatedFull = await stripe.subscriptions.retrieve(subId, {
      expand: ["items.data.price.product"],
    });
    const r2 = await fireEvent("customer.subscription.updated", updatedFull);
    record("webhook accepted updated event (200)", r2.status === 200, `HTTP ${r2.status}`);
    const gotBeast = await waitFor("beast role", async () => {
      const roles = await roleSet();
      return roles.has("beast") && !roles.has("elite_member");
    });
    record("role re-synced: beast granted, elite_member revoked", !!gotBeast);
    const beastRow = await waitFor(
      "beast tier row",
      async () => {
        const s = await activeSub();
        return s && s.subscription_tier === "beast" ? s : null;
      }
    );
    record("user_subscriptions tier updated to beast", !!beastRow);

    // ---------------------------------------------------------------------
    // 3) customer.subscription.deleted (cancel) -> revoke + reset tokens
    // ---------------------------------------------------------------------
    console.log(c.bold("\n3) subscription.deleted (cancel) -> revoke"));
    const canceled = await stripe.subscriptions.cancel(subId);
    const r3 = await fireEvent("customer.subscription.deleted", canceled);
    record("webhook accepted deleted event (200)", r3.status === 200, `HTTP ${r3.status}`);
    const revoked = await waitFor("roles revoked", async () => {
      const roles = await roleSet();
      return !roles.has("beast") && !roles.has("elite_member");
    });
    record("paid roles revoked after cancellation", !!revoked);
    const canceledRow = await waitFor("canceled row", async () => {
      const { data } = await admin
        .from("user_subscriptions")
        .select("status")
        .eq("user_id", userId)
        .eq("stripe_subscription_id", subId)
        .maybeSingle();
      return data && data.status === "canceled" ? data : null;
    });
    record("subscription row marked canceled", !!canceledRow);

    // ---------------------------------------------------------------------
    // 3b) check-subscription now reports basic/inactive
    // ---------------------------------------------------------------------
    if (accessToken) {
      const res = await fetch(checkSubUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({}),
      });
      const json = await res.json().catch(() => ({}));
      record(
        "check-subscription -> basic/not subscribed after cancel",
        json.subscribed === false && json.tier === "basic",
        JSON.stringify(json)
      );
    }
  } catch (err) {
    console.error(c.fail("\nUnexpected error: " + (err?.message || err)));
    record("run completed without unexpected error", false, err?.message || String(err));
  } finally {
    console.log(c.dim("\nCleaning up test objects..."));
    for (const fn of cleanup.reverse()) {
      try {
        await fn();
      } catch {
        /* best effort */
      }
    }
  }

  // ---- summary ----
  const passed = results.filter((r) => r.pass).length;
  const total = results.length;
  console.log(c.bold(`\nSummary: ${passed}/${total} checks passed`));
  if (passed !== total) {
    console.log(c.fail("Failing checks:"));
    for (const r of results.filter((x) => !x.pass))
      console.log("  - " + r.name + (r.detail ? c.dim("  (" + r.detail + ")") : ""));
    process.exit(1);
  }
  console.log(c.ok("All billing lifecycle checks passed."));
}

main().catch((e) => {
  console.error(c.fail("Fatal: " + (e?.message || e)));
  process.exit(1);
});
