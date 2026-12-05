#!/usr/bin/env node
/**
 * Task #57 — Stripe-mechanics verification for change-subscription.
 *
 * Exercises, against a REAL Stripe test-mode account, the exact operations
 * `supabase/functions/change-subscription/index.ts` performs:
 *
 *   - immediate upgrade: subscriptions.update with proration_behavior
 *     'always_invoice' + payment_behavior 'error_if_incomplete'
 *   - scheduled downgrade / annual→monthly: release schedule, create
 *     from_subscription, update with the two-phase construction
 *   - cancel / resume via cancel_at_period_end
 *   - clear_scheduled_change via subscriptionSchedules.release
 *   - declined card (4000000000000341) on an upgrade: must throw a card
 *     error and leave the subscription untouched with no open invoice
 *
 * Also validates `billing-summary`'s readScheduledChange() phase-reading
 * logic against the live schedule object.
 *
 * Creates its own elite/beast products+prices (metadata.tier set, same
 * product per tier for monthly+annual) and cleans everything up.
 *
 * Requires STRIPE_SECRET_KEY (sk_test_...) in env. Refuses live keys.
 */
import Stripe from "stripe";

const key = process.env.STRIPE_SECRET_KEY;
if (!key || !key.startsWith("sk_test_")) {
  console.error("Need a test-mode STRIPE_SECRET_KEY");
  process.exit(2);
}
const stripe = new Stripe(key, { apiVersion: "2023-10-16" });

const results = [];
function record(name, pass, detail = "") {
  results.push({ name, pass });
  console.log(`  [${pass ? "PASS" : "FAIL"}] ${name}${detail ? "  — " + detail : ""}`);
}

/* ---- verbatim ports of the edge-function helpers under test ---- */

async function releaseSchedule(subscription) {
  const ref = subscription.schedule;
  const scheduleId = typeof ref === "string" ? ref : ref?.id;
  if (!scheduleId) return;
  try {
    await stripe.subscriptionSchedules.release(scheduleId);
  } catch (err) {
    console.log(`    (release ${scheduleId} threw: ${err.message})`);
  }
}

async function scheduleAtPeriodEnd(subscription, currentPriceId, targetPriceId, metadata) {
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
  return schedule.id;
}

// billing-summary's readScheduledChange, with lookupPrice replaced by the
// price map we build below.
function readScheduledChange(schedule, currentPriceId, priceMap) {
  if (!schedule || schedule.status === "released" || schedule.status === "canceled") return null;
  const phases = schedule.phases ?? [];
  if (phases.length < 2) return null;
  const upcoming = phases[phases.length - 1];
  const priceRef = upcoming.items?.[0]?.price;
  const priceId = typeof priceRef === "string" ? priceRef : priceRef?.id ?? null;
  if (!priceId || priceId === currentPriceId) return null;
  const resolved = priceMap[priceId];
  if (!resolved) return null;
  return {
    tier: resolved.tier,
    interval: resolved.interval,
    effective_at: new Date(upcoming.start_date * 1000).toISOString(),
  };
}

/* ------------------------------ setup ------------------------------ */

const cleanup = [];
const priceMap = {}; // priceId -> {tier, interval}

async function makeTier(tier, monthlyAmount, annualAmount) {
  const product = await stripe.products.create({
    name: `Verify ${tier} (task-57)`,
    metadata: { tier },
  });
  cleanup.push(() => stripe.products.update(product.id, { active: false }));
  const monthly = await stripe.prices.create({
    product: product.id, currency: "usd", unit_amount: monthlyAmount,
    recurring: { interval: "month" },
  });
  const annual = await stripe.prices.create({
    product: product.id, currency: "usd", unit_amount: annualAmount,
    recurring: { interval: "year" },
  });
  priceMap[monthly.id] = { tier, interval: "monthly" };
  priceMap[annual.id] = { tier, interval: "annual" };
  return { monthly: monthly.id, annual: annual.id };
}

async function latestSub(id) {
  return stripe.subscriptions.retrieve(id, { expand: ["schedule"] });
}

async function main() {
  const elite = await makeTier("elite", 4900, 49000);
  const beast = await makeTier("beast", 9900, 99000);

  const goodPm = await stripe.paymentMethods.create({ type: "card", card: { token: "tok_visa" } });
  const customer = await stripe.customers.create({
    email: "verify-task57@example.com",
    payment_method: goodPm.id,
    invoice_settings: { default_payment_method: goodPm.id },
    metadata: { verify: "task-57" },
  });
  cleanup.push(() => stripe.customers.del(customer.id));

  let sub = await stripe.subscriptions.create({
    customer: customer.id,
    items: [{ price: elite.monthly }],
    metadata: { tier: "elite" },
  });
  record("setup: elite/monthly subscription active", sub.status === "active", sub.id);
  cleanup.push(async () => {
    try { await releaseSchedule(await latestSub(sub.id)); } catch {}
    await stripe.subscriptions.cancel(sub.id).catch(() => {});
  });

  /* 1) immediate upgrade elite→beast, prorated invoice */
  console.log("\n1) Upgrade elite→beast (immediate, always_invoice, error_if_incomplete)");
  {
    const cur = await latestSub(sub.id);
    const updated = await stripe.subscriptions.update(sub.id, {
      items: [{ id: cur.items.data[0].id, price: beast.monthly }],
      proration_behavior: "always_invoice",
      payment_behavior: "error_if_incomplete",
      metadata: { tier: "beast" },
    });
    record("subscription now on beast monthly", updated.items.data[0].price.id === beast.monthly);
    record("subscription still active", updated.status === "active");
    const invs = await stripe.invoices.list({ subscription: sub.id, limit: 3 });
    const proration = invs.data.find((i) => i.billing_reason === "subscription_update");
    record("proration invoice created and PAID",
      !!proration && proration.status === "paid" && proration.amount_due > 0,
      proration ? `amount_due=${proration.amount_due} status=${proration.status}` : "none found");
  }

  /* 2) scheduled downgrade beast→elite */
  console.log("\n2) Downgrade beast→elite (scheduled at period end)");
  {
    const cur = await latestSub(sub.id);
    const schedId = await scheduleAtPeriodEnd(cur, beast.monthly, elite.monthly, { tier: "elite" });
    const sched = await stripe.subscriptionSchedules.retrieve(schedId);
    record("schedule created & not_started/active", ["active", "not_started"].includes(sched.status), sched.status);
    record("two phases", sched.phases.length === 2);
    const phase2 = sched.phases[1];
    record("phase 2 = elite monthly", phase2.items[0].price === elite.monthly);
    record("phase 2 starts at current period end",
      phase2.start_date === cur.current_period_end,
      `phase2.start=${phase2.start_date} cpe=${cur.current_period_end}`);
    record("end_behavior release", sched.end_behavior === "release");
    // billing-summary read-back
    const after = await latestSub(sub.id);
    const change = readScheduledChange(after.schedule, beast.monthly, priceMap);
    record("billing-summary reads back {elite, monthly, effective_at}",
      change?.tier === "elite" && change?.interval === "monthly" &&
      change?.effective_at === new Date(cur.current_period_end * 1000).toISOString(),
      JSON.stringify(change));
    record("current price unchanged until renewal",
      after.items.data[0].price.id === beast.monthly);
  }

  /* 3) clear_scheduled_change */
  console.log("\n3) clear_scheduled_change (Keep current plan)");
  {
    const cur = await latestSub(sub.id);
    await releaseSchedule(cur);
    const after = await latestSub(sub.id);
    record("schedule detached", after.schedule == null);
    record("still on beast monthly, active",
      after.items.data[0].price.id === beast.monthly && after.status === "active");
    const change = readScheduledChange(after.schedule, beast.monthly, priceMap);
    record("billing-summary shows no scheduled change", change === null);
  }

  /* 4) monthly→annual (immediate) */
  console.log("\n4) beast monthly→annual (immediate interval upgrade)");
  {
    const cur = await latestSub(sub.id);
    const updated = await stripe.subscriptions.update(sub.id, {
      items: [{ id: cur.items.data[0].id, price: beast.annual }],
      proration_behavior: "always_invoice",
      payment_behavior: "error_if_incomplete",
      metadata: { tier: "beast" },
    });
    record("now on beast annual", updated.items.data[0].price.id === beast.annual);
    const invs = await stripe.invoices.list({ subscription: sub.id, limit: 3 });
    const proration = invs.data.find((i) => i.billing_reason === "subscription_update" && i.lines.data.some(l => l.price?.id === beast.annual));
    record("annual switch invoiced & paid", !!proration && proration.status === "paid",
      proration ? `amount_due=${proration.amount_due}` : "none");
  }

  /* 5) annual→monthly (scheduled) */
  console.log("\n5) beast annual→monthly (scheduled at period end)");
  {
    const cur = await latestSub(sub.id);
    const schedId = await scheduleAtPeriodEnd(cur, beast.annual, beast.monthly, { tier: "beast" });
    const sched = await stripe.subscriptionSchedules.retrieve(schedId);
    const phase2 = sched.phases[1];
    record("phase 2 = beast monthly at annual period end",
      phase2.items[0].price === beast.monthly && phase2.start_date === cur.current_period_end);
    const after = await latestSub(sub.id);
    const change = readScheduledChange(after.schedule, beast.annual, priceMap);
    record("read back as {beast, monthly}", change?.tier === "beast" && change?.interval === "monthly", JSON.stringify(change));
    // clean it for next step
    await releaseSchedule(after);
  }

  /* 6) cancel then resume */
  console.log("\n6) cancel → resume (Keep my subscription)");
  {
    const cur = await latestSub(sub.id);
    await releaseSchedule(cur); // cancel path releases first
    const canceled = await stripe.subscriptions.update(sub.id, { cancel_at_period_end: true });
    record("cancel_at_period_end set", canceled.cancel_at_period_end === true &&
      canceled.status === "active", `ends ${new Date(canceled.current_period_end * 1000).toISOString()}`);
    const resumed = await stripe.subscriptions.update(sub.id, { cancel_at_period_end: false });
    record("resume clears cancel_at_period_end", resumed.cancel_at_period_end === false);
  }

  /* 7) scheduled downgrade + cancel: cancel must release the schedule first */
  console.log("\n7) cancel while a downgrade is scheduled (schedule must be released)");
  {
    let cur = await latestSub(sub.id);
    await scheduleAtPeriodEnd(cur, beast.annual, elite.monthly, { tier: "elite" });
    cur = await latestSub(sub.id);
    record("schedule present before cancel", cur.schedule != null);
    await releaseSchedule(cur);
    const canceled = await stripe.subscriptions.update(sub.id, { cancel_at_period_end: true });
    const after = await latestSub(sub.id);
    record("schedule gone + cancel set", after.schedule == null && canceled.cancel_at_period_end === true);
    await stripe.subscriptions.update(sub.id, { cancel_at_period_end: false });
  }

  /* 8) declined card on upgrade */
  console.log("\n8) declined card (4000000000000341) on an upgrade");
  {
    // fresh customer+sub on elite monthly whose default card attaches fine but declines charges
    const badPm = await stripe.paymentMethods.create({ type: "card", card: { token: "tok_chargeCustomerFail" } });
    const cust2 = await stripe.customers.create({
      email: "verify-task57-decline@example.com",
      metadata: { verify: "task-57" },
    });
    cleanup.push(() => stripe.customers.del(cust2.id));
    await stripe.paymentMethods.attach(badPm.id, { customer: cust2.id });
    await stripe.customers.update(cust2.id, { invoice_settings: { default_payment_method: badPm.id } });
    // create sub with a trial-less charge would fail; use good card first then swap default
    const goodPm2 = await stripe.paymentMethods.create({ type: "card", card: { token: "tok_visa" } });
    await stripe.paymentMethods.attach(goodPm2.id, { customer: cust2.id });
    const sub2 = await stripe.subscriptions.create({
      customer: cust2.id,
      items: [{ price: elite.monthly }],
      default_payment_method: goodPm2.id,
      metadata: { tier: "elite" },
    });
    cleanup.push(() => stripe.subscriptions.cancel(sub2.id).catch(() => {}));
    record("decline setup: elite sub active on good card", sub2.status === "active");
    // now make the DECLINING card the one charged for the upgrade
    await stripe.subscriptions.update(sub2.id, { default_payment_method: badPm.id });

    let threw = null;
    try {
      await stripe.subscriptions.update(sub2.id, {
        items: [{ id: sub2.items.data[0].id, price: beast.monthly }],
        proration_behavior: "always_invoice",
        payment_behavior: "error_if_incomplete",
        metadata: { tier: "beast" },
      });
    } catch (err) {
      threw = err;
    }
    record("upgrade request throws a card error", !!threw && threw.type === "StripeCardError",
      threw ? `${threw.type}: ${threw.message}` : "no error thrown!");

    const after2 = await stripe.subscriptions.retrieve(sub2.id);
    record("subscription NOT switched (still elite monthly)",
      after2.items.data[0].price.id === elite.monthly);
    record("subscription still active (not past_due/incomplete)", after2.status === "active", after2.status);
    const invs2 = await stripe.invoices.list({ subscription: sub2.id, limit: 5 });
    const bad = invs2.data.filter((i) => i.status === "open" || i.status === "uncollectible");
    record("no open/unpaid invoice left behind", bad.length === 0,
      invs2.data.map((i) => `${i.billing_reason}:${i.status}`).join(", "));
  }

  /* cleanup */
  console.log("\nCleaning up test objects...");
  for (const fn of cleanup.reverse()) { try { await fn(); } catch {} }

  const passed = results.filter((r) => r.pass).length;
  console.log(`\nSummary: ${passed}/${results.length} checks passed`);
  process.exit(passed === results.length ? 0 : 1);
}

main().catch((e) => { console.error("Fatal:", e?.message || e); process.exit(1); });
