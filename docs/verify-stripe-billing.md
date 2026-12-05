# Stripe billing verification (Task #48)

`npm run verify:stripe` exercises the full Stripe subscription lifecycle against
the **deployed** Supabase edge functions and asserts that roles and token
allocation stay in sync. It is safe to re-run and cleans up everything it
creates.

## What it checks

1. **Preflight config** — `STRIPE_PRICE_ID_ELITE` / `STRIPE_PRICE_ID_BEAST` exist,
   are active recurring prices, and their products resolve to the right tier via
   `metadata.tier` (or a name match). This catches the "wrong price id / missing
   product metadata.tier" silent failures.
2. **checkout.session.completed** → grants `elite_member` for elite, writes an
   active `user_subscriptions` row.
3. **check-subscription** → reports `subscribed:true, tier:elite, status:active`
   (only when `SUPABASE_ANON_KEY`/publishable key is available to sign the test
   user in).
4. **customer.subscription.updated** (upgrade elite → beast) → revokes
   `elite_member`, grants `beast`, updates the stored tier.
5. **customer.subscription.deleted** (cancel) → revokes the paid role, marks the
   row `canceled`, and `check-subscription` falls back to `basic`.

It works **without an interactive browser checkout**: it creates real test-mode
Stripe objects (customer, subscription with `tok_visa`), then POSTs correctly
**signed** Stripe events to your deployed `stripe-webhook`, so the true DB + RPC
path runs end to end.

## Required configuration

Add these as Replit secrets (or `.env`), then run `npm run verify:stripe`:

| Key | What |
| --- | --- |
| `STRIPE_SECRET_KEY` | **test-mode** key (`sk_test_…`). The script refuses to run against a live key. |
| `STRIPE_WEBHOOK_SECRET_TEST` | signing secret (`whsec_…`) of the deployed `stripe-webhook` endpoint. Falls back to `STRIPE_WEBHOOK_SECRET`. |
| `SUPABASE_URL` | project URL (already in `.env`). |
| `SUPABASE_SERVICE_ROLE_KEY` | service role key (reads roles, writes/cleans test data). |
| `STRIPE_PRICE_ID_ELITE` | test-mode price id (`price_…`) for the Elite plan. |
| `STRIPE_PRICE_ID_BEAST` | test-mode price id (`price_…`) for the Beast plan. |

Optional:

| Key | What |
| --- | --- |
| `SUPABASE_FUNCTIONS_URL` | defaults to `${SUPABASE_URL}/functions/v1`. |
| `SUPABASE_ANON_KEY` / `SUPABASE_PUBLISHABLE_KEY` | enables the `check-subscription` assertions. |

## Interpreting results

Each step prints `PASS`/`FAIL` and a summary line. A non-zero exit means at least
one check failed — the failing checks are listed with detail (HTTP status,
resolved tier, etc.). The webhook signing check failing (`HTTP 400`) means
`STRIPE_WEBHOOK_SECRET_TEST` does not match what the deployed function has
configured.
