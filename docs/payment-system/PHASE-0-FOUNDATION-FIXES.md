# Phase 0: Foundation Fixes (CRITICAL)

**Status:** 🔴 Not Started
**Priority:** P0 - Critical
**Duration:** 3 days
**Team:** 1 Backend Developer
**Blocks:** All other phases

---

## Overview

⚠️ **BLOCKING ISSUE:** The Stripe webhook handler references database tables and functions that don't exist. This must be fixed before any other work can proceed.

### What's Broken
- Webhook calls `user_subscriptions` table (doesn't exist)
- Webhook calls `sync_subscription_to_role()` RPC function (doesn't exist)
- Webhook calls `reset_monthly_token_allocation()` RPC function (doesn't exist)
- Current webhook will fail at runtime when Stripe sends events

### Impact
- **Cannot process subscriptions** even if checkout is built
- **Cannot track payment status**
- **Cannot grant access** to users who pay

---

## Tasks Breakdown

### Epic 0.1: Fix Webhook Dependencies

---

#### Task 0.1.1: Create `user_subscriptions` table migration ⭐
**Status:** 🔴 Not Started
**Assignee:** Backend Dev
**Effort:** 4 hours
**Priority:** P0

**Description:**
The Stripe webhook handler at [supabase/functions/stripe-webhook/index.ts:185-200](../../supabase/functions/stripe-webhook/index.ts#L185-L200) tries to upsert records to a `user_subscriptions` table that doesn't exist in the database schema.

**Acceptance Criteria:**
- [ ] Create migration file: `/supabase/migrations/[timestamp]_create_user_subscriptions.sql`
- [ ] Table created with all fields referenced in webhook handler
- [ ] Foreign key to `profiles(id)` with `ON DELETE CASCADE`
- [ ] Unique constraint on `stripe_subscription_id`
- [ ] Composite unique constraint on `(user_id, status)` WHERE status = 'active'
- [ ] Check constraint on `subscription_tier` (values: 'basic', 'pro', 'elite', 'beast')
- [ ] Check constraint on `status` (values: 'active', 'past_due', 'canceled', 'incomplete', 'trialing', 'paused')
- [ ] RLS policies enabled with appropriate permissions
- [ ] Indexes on `stripe_customer_id` and `stripe_subscription_id`
- [ ] Migration runs successfully on local database
- [ ] No errors in Supabase logs

**SQL Schema:**
```sql
-- Create subscription tier enum
CREATE TYPE subscription_tier AS ENUM ('basic', 'pro', 'elite', 'beast');

-- Create subscription status enum
CREATE TYPE subscription_status AS ENUM ('active', 'past_due', 'canceled', 'incomplete', 'trialing', 'paused');

-- Create user_subscriptions table
CREATE TABLE user_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  subscription_tier subscription_tier NOT NULL,
  subscription_source TEXT DEFAULT 'stripe',
  status subscription_status NOT NULL DEFAULT 'active',
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT UNIQUE,
  stripe_price_id TEXT,
  current_period_start TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  cancel_at_period_end BOOLEAN DEFAULT false,
  canceled_at TIMESTAMPTZ,
  trial_start TIMESTAMPTZ,
  trial_end TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  CONSTRAINT unique_active_subscription UNIQUE(user_id, status) WHERE status = 'active'::subscription_status
);

-- Create indexes
CREATE INDEX idx_user_subscriptions_user_id ON user_subscriptions(user_id);
CREATE INDEX idx_user_subscriptions_stripe_customer ON user_subscriptions(stripe_customer_id);
CREATE INDEX idx_user_subscriptions_stripe_subscription ON user_subscriptions(stripe_subscription_id);
CREATE INDEX idx_user_subscriptions_status ON user_subscriptions(status);

-- Enable RLS
ALTER TABLE user_subscriptions ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view own subscriptions" ON user_subscriptions
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all subscriptions" ON user_subscriptions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM user_roles
      WHERE user_id = auth.uid() AND role = 'admin'::app_role
    )
  );

-- Service role can manage subscriptions (for webhook)
CREATE POLICY "Service role can manage subscriptions" ON user_subscriptions
  FOR ALL USING (auth.jwt()->>'role' = 'service_role');

-- Trigger to update updated_at
CREATE TRIGGER update_user_subscriptions_updated_at
  BEFORE UPDATE ON user_subscriptions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
```

**Dependencies:** None

**Testing:**
```sql
-- Test insert
INSERT INTO user_subscriptions (
  user_id,
  subscription_tier,
  status,
  stripe_customer_id,
  stripe_subscription_id
) VALUES (
  'some-user-uuid',
  'pro',
  'active',
  'cus_test123',
  'sub_test123'
);

-- Test unique constraint (should fail)
INSERT INTO user_subscriptions (
  user_id,
  subscription_tier,
  status
) VALUES (
  'some-user-uuid',
  'elite',
  'active'
); -- Should fail due to unique active subscription constraint
```

---

#### Task 0.1.2: Create `sync_subscription_to_role` RPC function
**Status:** 🔴 Not Started
**Assignee:** Backend Dev
**Effort:** 3 hours
**Priority:** P0
**Dependencies:** Task 0.1.1

**Description:**
The webhook handler at [line 208-212](../../supabase/functions/stripe-webhook/index.ts#L208-L212) calls `sync_subscription_to_role` RPC function that doesn't exist. This function syncs subscription tiers to the `user_roles` table.

**Acceptance Criteria:**
- [ ] Function created as `SECURITY DEFINER`
- [ ] Accepts parameters: `p_user_id UUID`, `p_tier TEXT`, `p_action TEXT`
- [ ] On `grant`: adds role to `user_roles` if not exists
- [ ] On `revoke`: removes role from `user_roles`
- [ ] Maps subscription tiers to roles:
  - `'pro'` → `'elite_member'`
  - `'elite'` → `'elite_member'`
  - `'beast'` → `'beast'`
  - `'basic'` → `'user'`
- [ ] Returns success/error status as JSONB
- [ ] Handles idempotent operations (calling twice doesn't break)
- [ ] Function tested with various tier values

**SQL Implementation:**
```sql
CREATE OR REPLACE FUNCTION sync_subscription_to_role(
  p_user_id UUID,
  p_tier TEXT,
  p_action TEXT DEFAULT 'grant'
)
RETURNS JSONB
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
  v_role app_role;
  v_result JSONB;
BEGIN
  -- Validate action
  IF p_action NOT IN ('grant', 'revoke') THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Invalid action. Must be grant or revoke.'
    );
  END IF;

  -- Map subscription tier to app role
  v_role := CASE p_tier
    WHEN 'pro' THEN 'elite_member'::app_role
    WHEN 'elite' THEN 'elite_member'::app_role
    WHEN 'beast' THEN 'beast'::app_role
    WHEN 'basic' THEN 'user'::app_role
    ELSE 'user'::app_role
  END;

  -- Grant or revoke role
  IF p_action = 'grant' THEN
    -- Add role if not exists
    INSERT INTO user_roles (user_id, role)
    VALUES (p_user_id, v_role)
    ON CONFLICT (user_id, role) DO NOTHING;

    v_result := jsonb_build_object(
      'success', true,
      'action', 'granted',
      'role', v_role,
      'user_id', p_user_id
    );

  ELSIF p_action = 'revoke' THEN
    -- Remove role
    DELETE FROM user_roles
    WHERE user_id = p_user_id AND role = v_role;

    v_result := jsonb_build_object(
      'success', true,
      'action', 'revoked',
      'role', v_role,
      'user_id', p_user_id
    );
  END IF;

  RETURN v_result;

EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', SQLERRM,
      'detail', SQLSTATE
    );
END;
$$;

-- Grant execute permission to service role (for webhook)
GRANT EXECUTE ON FUNCTION sync_subscription_to_role TO service_role;
```

**Testing:**
```sql
-- Test grant
SELECT sync_subscription_to_role(
  'some-user-uuid'::UUID,
  'pro',
  'grant'
);

-- Verify role added
SELECT * FROM user_roles WHERE user_id = 'some-user-uuid';

-- Test revoke
SELECT sync_subscription_to_role(
  'some-user-uuid'::UUID,
  'pro',
  'revoke'
);

-- Verify role removed
SELECT * FROM user_roles WHERE user_id = 'some-user-uuid';
```

---

#### Task 0.1.3: Create `reset_monthly_token_allocation` RPC function
**Status:** 🔴 Not Started
**Assignee:** Backend Dev
**Effort:** 2 hours
**Priority:** P0
**Dependencies:** Task 0.1.1

**Description:**
Webhook calls `reset_monthly_token_allocation` to reset usage limits when subscription renews. Function doesn't exist.

**Acceptance Criteria:**
- [ ] Function created as `SECURITY DEFINER`
- [ ] Accepts parameter: `p_user_id UUID`
- [ ] Resets token counts for the user in relevant tables
- [ ] Sets `last_reset_date` to current timestamp
- [ ] Returns success status as JSONB
- [ ] Idempotent (safe to call multiple times)
- [ ] Works even if user has no existing usage records

**SQL Implementation:**
```sql
CREATE OR REPLACE FUNCTION reset_monthly_token_allocation(
  p_user_id UUID
)
RETURNS JSONB
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
  v_rows_updated INTEGER := 0;
BEGIN
  -- Reset usage in user_gamma_plans if exists
  UPDATE user_gamma_plans
  SET
    current_month_usage = 0,
    last_reset_date = now()
  WHERE user_id = p_user_id;

  GET DIAGNOSTICS v_rows_updated = ROW_COUNT;

  -- Reset usage in user_subscriptions (add column if needed)
  UPDATE user_subscriptions
  SET
    current_month_tokens = 0,
    updated_at = now()
  WHERE user_id = p_user_id AND status = 'active';

  -- Note: Add other usage reset logic as needed for other tables

  RETURN jsonb_build_object(
    'success', true,
    'user_id', p_user_id,
    'reset_at', now(),
    'rows_updated', v_rows_updated
  );

EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', SQLERRM,
      'user_id', p_user_id
    );
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION reset_monthly_token_allocation TO service_role;
```

**Note:** You may need to add `current_month_tokens` column to `user_subscriptions`:
```sql
ALTER TABLE user_subscriptions
  ADD COLUMN IF NOT EXISTS current_month_tokens BIGINT DEFAULT 0;
```

---

#### Task 0.1.4: Test Stripe webhook end-to-end
**Status:** 🔴 Not Started
**Assignee:** Backend Dev + QA
**Effort:** 4 hours
**Priority:** P0
**Dependencies:** Tasks 0.1.1, 0.1.2, 0.1.3

**Description:**
Validate that the webhook handler can now process Stripe events without database errors.

**Acceptance Criteria:**
- [ ] Deploy migrations to local/dev environment
- [ ] Use Stripe CLI to forward webhooks to local edge function
- [ ] Test `checkout.session.completed` event creates subscription
- [ ] Test `customer.subscription.updated` event updates subscription
- [ ] Test `customer.subscription.deleted` event cancels subscription
- [ ] Test `invoice.payment_succeeded` event marks subscription active
- [ ] Test `invoice.payment_failed` event marks subscription past_due
- [ ] Verify `user_subscriptions` records created correctly
- [ ] Verify `user_roles` updated correctly
- [ ] Verify token allocation reset correctly
- [ ] Check Supabase logs for errors (should be none)
- [ ] Document any edge cases found

**Test Setup:**
```bash
# Install Stripe CLI
# https://stripe.com/docs/stripe-cli

# Login to Stripe
stripe login

# Forward webhooks to local Supabase function
stripe listen --forward-to http://localhost:54321/functions/v1/stripe-webhook

# In another terminal, trigger test events
stripe trigger checkout.session.completed
stripe trigger customer.subscription.updated
stripe trigger customer.subscription.deleted
stripe trigger invoice.payment_succeeded
stripe trigger invoice.payment_failed
```

**Manual Test Checklist:**
- [ ] Create test user in Supabase Auth
- [ ] Trigger `checkout.session.completed` with test user email
- [ ] Query `user_subscriptions` - record exists with status='active'
- [ ] Query `user_roles` - elite_member role added
- [ ] Trigger `customer.subscription.deleted`
- [ ] Query `user_subscriptions` - status changed to 'canceled'
- [ ] Query `user_roles` - elite_member role removed (optional behavior)
- [ ] Check Supabase Edge Functions logs - no errors
- [ ] Check Stripe webhook dashboard - all events show "succeeded"

**Expected Database State After checkout.session.completed:**
```sql
-- user_subscriptions should have new record
SELECT * FROM user_subscriptions WHERE user_id = 'test-user-uuid';
/*
Expected:
- id: (uuid)
- user_id: test-user-uuid
- subscription_tier: 'pro'
- status: 'active'
- stripe_customer_id: 'cus_...'
- stripe_subscription_id: 'sub_...'
- current_period_start: (timestamp)
- current_period_end: (timestamp)
*/

-- user_roles should have elite_member role
SELECT * FROM user_roles WHERE user_id = 'test-user-uuid';
/*
Expected:
- user_id: test-user-uuid
- role: 'elite_member'
*/
```

---

#### Task 0.1.5: Deploy foundation fixes to production
**Status:** 🔴 Not Started
**Assignee:** DevOps / Backend Dev
**Effort:** 2 hours
**Priority:** P0
**Dependencies:** Task 0.1.4

**Description:**
Deploy validated fixes to production database and edge functions.

**Acceptance Criteria:**
- [ ] **Pre-deployment:**
  - [ ] Database backup created
  - [ ] Migration tested on staging environment
  - [ ] Rollback plan documented
  - [ ] Team notified of deployment window
- [ ] **Deployment:**
  - [ ] Run migration on production database
  - [ ] Verify migration succeeded (no errors)
  - [ ] Deploy updated webhook function to Supabase (if any changes)
  - [ ] Verify webhook secret environment variables are set:
    - `STRIPE_WEBHOOK_SECRET_LIVE`
    - `STRIPE_WEBHOOK_SECRET_TEST`
- [ ] **Post-deployment validation:**
  - [ ] Query new tables (should return empty results, not errors)
  - [ ] Call RPC functions manually (should return success)
  - [ ] Trigger test webhook from Stripe dashboard
  - [ ] Monitor Supabase logs for 1 hour
  - [ ] Check Stripe webhook dashboard - no failed events
- [ ] **Monitoring:**
  - [ ] Set up alert for webhook failures
  - [ ] Monitor for 24 hours
  - [ ] Document any issues in post-mortem

**Rollback Plan:**
```sql
-- If issues arise, rollback migration
-- (Save this as a separate migration file)
DROP TABLE IF EXISTS user_subscriptions CASCADE;
DROP FUNCTION IF EXISTS sync_subscription_to_role CASCADE;
DROP FUNCTION IF EXISTS reset_monthly_token_allocation CASCADE;
DROP TYPE IF EXISTS subscription_tier CASCADE;
DROP TYPE IF EXISTS subscription_status CASCADE;
```

**Environment Variables Checklist:**
```bash
# Verify these are set in Supabase project settings
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET_LIVE=whsec_...
STRIPE_WEBHOOK_SECRET_TEST=whsec_...
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...
```

**Deployment Commands:**
```bash
# Apply migration
supabase db push

# Or via Supabase dashboard: Database > Migrations > Run migration

# Verify tables exist
psql $DATABASE_URL -c "SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_name='user_subscriptions';"

# Test RPC functions
psql $DATABASE_URL -c "SELECT sync_subscription_to_role('00000000-0000-0000-0000-000000000000'::UUID, 'pro', 'grant');"
```

---

## Definition of Done (Phase 0)

This phase is complete when:
- ✅ All 5 tasks marked as complete
- ✅ Migration deployed to production without errors
- ✅ Stripe webhook processing test events successfully
- ✅ `user_subscriptions` table receiving data
- ✅ `user_roles` being updated by webhook
- ✅ No errors in Supabase logs for 24 hours
- ✅ Stripe webhook dashboard shows 100% success rate

**Sign-off Required:** Backend Developer, Tech Lead

---

## Blockers & Risks

| Risk | Mitigation |
|------|------------|
| Migration fails due to conflicting table names | Run migration on staging first |
| Webhook signature verification fails | Verify webhook secrets are correct |
| RPC functions can't access tables due to RLS | Use `SECURITY DEFINER` and service role |
| Existing users don't have subscriptions | Phase 1 will add migration tool logic |

---

## Next Phase

Once Phase 0 is complete, proceed to:
**[Phase 1: Database Architecture](./PHASE-1-DATABASE-ARCHITECTURE.md)**

Phase 1 will build the Entitlements Broker database schema on top of these foundations.

---

**Status Legend:**
- 🔴 Not Started
- 🟡 In Progress
- 🟢 Completed
- ⚠️ Blocked
