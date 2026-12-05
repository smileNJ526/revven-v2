# Payment System Implementation - Task Breakdown
**Project:** PRO Tier Subscription System with Entitlements Broker
**Status:** In Planning
**Last Updated:** 2025-11-05

---

## 📁 Documentation Organization

**This is the master reference document.** For easier navigation, the content has been divided into manageable phase documents:

### 🎯 Start Here
- **[Executive Summary](./docs/payment-system/00-EXECUTIVE-SUMMARY.md)** - For managers and stakeholders
- **[README](./docs/payment-system/README.md)** - Overview and navigation guide
- **[Quick Reference](./docs/payment-system/QUICK-REFERENCE.md)** - Sprint planning and status tracking

### 📋 Phase Documents (For Developers)
1. [Phase 0: Foundation Fixes](./docs/payment-system/PHASE-0-FOUNDATION-FIXES.md) - **START HERE** (3 days)
2. [Phase 1: Database Architecture](./docs/payment-system/PHASE-1-DATABASE-ARCHITECTURE.md) (5 days)
3. [Phase 2: Stripe Integration](./docs/payment-system/PHASE-2-STRIPE-INTEGRATION.md) (7 days)
4. [Phase 3: Entitlements Broker](./docs/payment-system/PHASE-3-ENTITLEMENTS-BROKER.md) (10 days)
5. [Phase 4: Tier Enforcement](./docs/payment-system/PHASE-4-TIER-ENFORCEMENT.md) (8 days)
6. [Phase 5: Member Portal](./docs/payment-system/PHASE-5-MEMBER-PORTAL.md) (7 days)
7. [Phase 6: Admin Dashboard](./docs/payment-system/PHASE-6-ADMIN-DASHBOARD.md) (5 days)
8. [Phase 7: Testing & Polish](./docs/payment-system/PHASE-7-TESTING-POLISH.md) (5 days)
9. [Phase 8: Analytics & Monitoring](./docs/payment-system/PHASE-8-ANALYTICS-MONITORING.md) (4 days)

---

## Executive Summary

**Objective:** Transform the current invite-code-based membership into a Stripe-powered subscription system where PRO members get access to bundled tools based on their subscription status.

**Architecture Pattern:** PRO → Entitlements Broker → Tools (4-Tier Enforcement Model)

**Current State:**
- ✅ 70% Foundation Complete (Auth, RLS, Role System)
- ⚠️ Stripe webhook exists but database tables missing
- ❌ No checkout flow or billing portal
- ❌ Tools not gated by subscription tier

---

## Quick Reference

| Phase | Status | Completion | Priority | ETA |
|-------|--------|-----------|----------|-----|
| [Phase 0: Foundation Fixes](#phase-0-foundation-fixes-critical) | 🔴 Not Started | 0/5 | P0 - Critical | 3 days |
| [Phase 1: Database Architecture](#phase-1-database-architecture) | 🔴 Not Started | 0/7 | P0 - Critical | 5 days |
| [Phase 2: Stripe Integration](#phase-2-stripe-integration) | 🔴 Not Started | 0/8 | P0 - Critical | 7 days |
| [Phase 3: Entitlements Broker](#phase-3-entitlements-broker-core-system) | 🔴 Not Started | 0/10 | P1 - High | 10 days |
| [Phase 4: Tier Enforcement](#phase-4-tier-enforcement-implementation) | 🔴 Not Started | 0/8 | P1 - High | 8 days |
| [Phase 5: Member Portal](#phase-5-member-portal-ux) | 🔴 Not Started | 0/9 | P2 - Medium | 7 days |
| [Phase 6: Admin Dashboard](#phase-6-admin-dashboard-operations) | 🔴 Not Started | 0/7 | P2 - Medium | 5 days |
| [Phase 7: Testing & Polish](#phase-7-testing--polish) | 🔴 Not Started | 0/6 | P3 - Normal | 5 days |
| [Phase 8: Analytics & Monitoring](#phase-8-analytics--monitoring) | 🔴 Not Started | 0/5 | P3 - Normal | 4 days |

**Total Estimated Timeline:** 8-10 weeks (with 2 developers)

---

## Phase 0: Foundation Fixes (CRITICAL)
**⚠️ BLOCKING: Must complete before Phase 1**
**Status:** 🔴 Not Started | **Priority:** P0 - Critical | **Effort:** 3 days

These tasks fix the broken Stripe webhook handler which references non-existent database tables and functions.

### Epic 0.1: Fix Webhook Dependencies

#### Task 0.1.1: Create `user_subscriptions` table migration
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 4 hours
- **Priority:** P0
- **Files:** Create `/supabase/migrations/[timestamp]_create_user_subscriptions.sql`

**Description:**
The Stripe webhook handler references a `user_subscriptions` table that doesn't exist in the database schema. This causes webhook processing to fail silently.

**Acceptance Criteria:**
- [ ] Table created with all fields referenced in [stripe-webhook/index.ts:185-200](supabase/functions/stripe-webhook/index.ts#L185-L200)
- [ ] Foreign key to `profiles(id)` with `ON DELETE CASCADE`
- [ ] Unique constraint on `stripe_subscription_id`
- [ ] Composite unique constraint on `(user_id, status)` for active subscriptions
- [ ] Check constraint on `subscription_tier` (values: 'basic', 'pro', 'elite', 'beast')
- [ ] Check constraint on `status` (values: 'active', 'past_due', 'canceled', 'incomplete', 'trialing', 'paused')
- [ ] RLS policies enabled with appropriate permissions
- [ ] Indexes on `stripe_customer_id` and `stripe_subscription_id`

**Schema:**
```sql
CREATE TABLE user_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  subscription_tier TEXT NOT NULL CHECK (subscription_tier IN ('basic', 'pro', 'elite', 'beast')),
  subscription_source TEXT DEFAULT 'stripe',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'past_due', 'canceled', 'incomplete', 'trialing', 'paused')),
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
  UNIQUE(user_id, status) WHERE status = 'active'
);
```

**Dependencies:** None

---

#### Task 0.1.2: Create `sync_subscription_to_role` RPC function
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 3 hours
- **Priority:** P0
- **Files:** Same migration file as 0.1.1
- **Dependencies:** Task 0.1.1

**Description:**
Webhook calls `sync_subscription_to_role` RPC function that doesn't exist. This function syncs subscription tiers to the `user_roles` table.

**Acceptance Criteria:**
- [ ] Function created as `SECURITY DEFINER`
- [ ] Accepts parameters: `p_user_id UUID`, `p_tier TEXT`, `p_action TEXT`
- [ ] On `grant`: adds role to `user_roles` if not exists
- [ ] On `revoke`: removes role from `user_roles`
- [ ] Maps subscription tiers to roles: `pro` → `elite_member`, `elite` → `elite_member`, `beast` → `beast`
- [ ] Returns success/error status
- [ ] Logs actions to audit table (if exists)
- [ ] Handles idempotent operations (calling twice doesn't break)

**Implementation Reference:**
```sql
CREATE OR REPLACE FUNCTION sync_subscription_to_role(
  p_user_id UUID,
  p_tier TEXT,
  p_action TEXT DEFAULT 'grant'
) RETURNS JSONB
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
  v_role app_role;
BEGIN
  -- Map tier to role
  v_role := CASE p_tier
    WHEN 'pro' THEN 'elite_member'::app_role
    WHEN 'elite' THEN 'elite_member'::app_role
    WHEN 'beast' THEN 'beast'::app_role
    ELSE 'user'::app_role
  END;

  IF p_action = 'grant' THEN
    INSERT INTO user_roles (user_id, role)
    VALUES (p_user_id, v_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  ELSIF p_action = 'revoke' THEN
    DELETE FROM user_roles WHERE user_id = p_user_id AND role = v_role;
  END IF;

  RETURN jsonb_build_object('success', true, 'role', v_role);
END;
$$;
```

---

#### Task 0.1.3: Create `reset_monthly_token_allocation` RPC function
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 2 hours
- **Priority:** P0
- **Files:** Same migration file as 0.1.1
- **Dependencies:** Task 0.1.1

**Description:**
Webhook calls `reset_monthly_token_allocation` to reset usage limits when subscription renews. Function doesn't exist.

**Acceptance Criteria:**
- [ ] Function created as `SECURITY DEFINER`
- [ ] Accepts parameter: `p_user_id UUID`
- [ ] Resets token counts for the user
- [ ] Sets `last_reset_date` to current timestamp
- [ ] Returns success status
- [ ] Idempotent (safe to call multiple times)

**Implementation Reference:**
```sql
CREATE OR REPLACE FUNCTION reset_monthly_token_allocation(
  p_user_id UUID
) RETURNS JSONB
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
BEGIN
  -- Reset usage in user_gamma_plans if exists
  UPDATE user_gamma_plans
  SET
    current_month_usage = 0,
    last_reset_date = now()
  WHERE user_id = p_user_id;

  -- Add other usage resets as needed

  RETURN jsonb_build_object('success', true, 'reset_at', now());
END;
$$;
```

---

#### Task 0.1.4: Test Stripe webhook end-to-end
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev + QA
- **Effort:** 4 hours
- **Priority:** P0
- **Files:** [supabase/functions/stripe-webhook/index.ts](supabase/functions/stripe-webhook/index.ts)
- **Dependencies:** Tasks 0.1.1, 0.1.2, 0.1.3

**Description:**
Validate that the webhook handler can now process Stripe events without database errors.

**Acceptance Criteria:**
- [ ] Deploy migration to local/dev environment
- [ ] Use Stripe CLI to send test webhook events
- [ ] Test `checkout.session.completed` event
- [ ] Test `customer.subscription.updated` event
- [ ] Test `customer.subscription.deleted` event
- [ ] Test `invoice.payment_succeeded` event
- [ ] Test `invoice.payment_failed` event
- [ ] Verify `user_subscriptions` records created correctly
- [ ] Verify `user_roles` updated correctly
- [ ] Verify token allocation reset correctly
- [ ] Check Supabase logs for errors
- [ ] Document any edge cases found

**Test Commands:**
```bash
# Forward Stripe webhooks to local
stripe listen --forward-to http://localhost:54321/functions/v1/stripe-webhook

# Trigger test event
stripe trigger checkout.session.completed
stripe trigger customer.subscription.updated
stripe trigger customer.subscription.deleted
```

---

#### Task 0.1.5: Deploy foundation fixes to production
- **Status:** 🔴 Not Started
- **Assignee:** DevOps
- **Effort:** 2 hours
- **Priority:** P0
- **Files:** Migration files, webhook function
- **Dependencies:** Task 0.1.4

**Description:**
Deploy validated fixes to production database and edge functions.

**Acceptance Criteria:**
- [ ] Run migration on production database (with rollback plan)
- [ ] Deploy updated webhook function to Supabase
- [ ] Verify webhook secret environment variables are set
- [ ] Monitor logs for 24 hours
- [ ] Confirm no errors in Stripe webhook dashboard
- [ ] Document deployment process

**Rollback Plan:**
- Keep old migration ready to revert
- Database backup before migration
- Can disable webhook endpoint if issues arise

---

## Phase 1: Database Architecture
**Status:** 🔴 Not Started | **Priority:** P0 - Critical | **Effort:** 5 days

Build the Entitlements Broker database schema as described in the requirements.

### Epic 1.1: Entitlements Broker Tables

#### Task 1.1.1: Create `benefit_templates` table
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 3 hours
- **Priority:** P0
- **Files:** Create `/supabase/migrations/[timestamp]_create_entitlements_broker.sql`

**Description:**
This table defines which tools/benefits are available at each subscription tier and how they're enforced.

**Acceptance Criteria:**
- [ ] Table created with all fields from requirements
- [ ] Enum for `enforcement_tier` (tier_3_sso, tier_2_api, tier_1_renewable, tier_0_perk)
- [ ] Enum for `subscription_tier` (basic, pro, elite, beast)
- [ ] Foreign key to `tools` table (nullable for non-tool benefits)
- [ ] RLS policies for admin-only writes
- [ ] Unique constraint on `(tool_id, subscription_tier)`

**Schema:**
```sql
CREATE TYPE enforcement_tier AS ENUM ('tier_3_sso', 'tier_2_api', 'tier_1_renewable', 'tier_0_perk');
CREATE TYPE subscription_tier AS ENUM ('basic', 'pro', 'elite', 'beast');

CREATE TABLE benefit_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tool_id UUID REFERENCES tools(id) ON DELETE CASCADE,
  tool_name TEXT NOT NULL, -- For non-database tools
  subscription_tier subscription_tier NOT NULL,
  enforcement_tier enforcement_tier NOT NULL,
  renewal_period INTERVAL DEFAULT '1 month',
  issuance_method TEXT, -- e.g., 'jwt_token', 'api_key', 'coupon_code', 'sso_redirect'
  partner_config JSONB, -- Partner API endpoints, credentials, etc.
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
```

---

#### Task 1.1.2: Create `entitlements` table
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 3 hours
- **Priority:** P0
- **Files:** Same migration as 1.1.1
- **Dependencies:** Task 1.1.1

**Description:**
Tracks each user's actual access to tools/benefits based on their subscription.

**Acceptance Criteria:**
- [ ] Table created with per-user, per-tool entitlement tracking
- [ ] Foreign keys to `user_subscriptions` and `benefit_templates`
- [ ] Status enum (active, paused, revoked, expired)
- [ ] `valid_until` for renewable benefits
- [ ] `partner_ref` for external system IDs (e.g., API seat ID)
- [ ] RLS policies for users to read own entitlements
- [ ] Index on `(user_id, status)`

**Schema:**
```sql
CREATE TYPE entitlement_status AS ENUM ('active', 'paused', 'revoked', 'expired');

CREATE TABLE entitlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  subscription_id UUID REFERENCES user_subscriptions(id) ON DELETE CASCADE,
  benefit_template_id UUID NOT NULL REFERENCES benefit_templates(id),
  tool_name TEXT NOT NULL,
  enforcement_tier enforcement_tier NOT NULL,
  status entitlement_status DEFAULT 'active',
  valid_until TIMESTAMPTZ,
  last_synced_at TIMESTAMPTZ DEFAULT now(),
  partner_ref TEXT, -- External system ID
  partner_status TEXT, -- Status from partner API
  metadata JSONB, -- Store partner-specific data
  error_message TEXT,
  retry_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_entitlements_user_status ON entitlements(user_id, status);
CREATE INDEX idx_entitlements_valid_until ON entitlements(valid_until) WHERE status = 'active';
```

---

#### Task 1.1.3: Create `license_issue_log` table
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 2 hours
- **Priority:** P1
- **Files:** Same migration as 1.1.1
- **Dependencies:** Task 1.1.1

**Description:**
Audit log for Tier 1 renewable license codes/tokens issued to users.

**Acceptance Criteria:**
- [ ] Table created for license/code tracking
- [ ] Fields for code/token, issued date, expiration
- [ ] Foreign key to `entitlements`
- [ ] RLS policies for users to read own licenses
- [ ] Index on `(user_id, tool_name, valid_until)`

**Schema:**
```sql
CREATE TABLE license_issue_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  entitlement_id UUID REFERENCES entitlements(id) ON DELETE CASCADE,
  tool_name TEXT NOT NULL,
  license_type TEXT NOT NULL, -- 'jwt_token', 'coupon_code', 'api_key', etc.
  license_code TEXT NOT NULL, -- The actual code/token
  issued_at TIMESTAMPTZ DEFAULT now(),
  valid_until TIMESTAMPTZ NOT NULL,
  redeemed_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  metadata JSONB
);

CREATE INDEX idx_license_log_user_tool ON license_issue_log(user_id, tool_name, valid_until);
```

---

#### Task 1.1.4: Create `payment_history` table
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 2 hours
- **Priority:** P1
- **Files:** Same migration as 1.1.1

**Description:**
Store invoice and payment history for user billing transparency.

**Acceptance Criteria:**
- [ ] Table created for payment tracking
- [ ] Fields from Stripe invoice object
- [ ] Foreign key to `user_subscriptions`
- [ ] RLS policies for users to view own payments
- [ ] Admin policies to view all payments

**Schema:**
```sql
CREATE TABLE payment_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  subscription_id UUID REFERENCES user_subscriptions(id),
  stripe_invoice_id TEXT UNIQUE NOT NULL,
  stripe_payment_intent_id TEXT,
  amount_paid INTEGER, -- in cents
  amount_due INTEGER,
  currency TEXT DEFAULT 'usd',
  status TEXT, -- 'paid', 'open', 'void', 'uncollectible'
  invoice_pdf TEXT, -- URL to Stripe-hosted PDF
  hosted_invoice_url TEXT,
  billing_reason TEXT, -- 'subscription_create', 'subscription_cycle', etc.
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_payment_history_user ON payment_history(user_id, created_at DESC);
```

---

#### Task 1.1.5: Create `subscription_events` audit log
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 2 hours
- **Priority:** P2
- **Files:** Same migration as 1.1.1

**Description:**
Comprehensive audit log for all subscription state changes.

**Acceptance Criteria:**
- [ ] Table created for event tracking
- [ ] Captures all subscription lifecycle events
- [ ] Stores Stripe webhook payloads
- [ ] Admin-readable only (via RLS)
- [ ] Partitioned by date for performance (optional)

**Schema:**
```sql
CREATE TABLE subscription_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  subscription_id UUID REFERENCES user_subscriptions(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL, -- 'created', 'updated', 'canceled', 'payment_failed', etc.
  event_source TEXT DEFAULT 'stripe', -- 'stripe', 'admin', 'system'
  old_status TEXT,
  new_status TEXT,
  old_tier TEXT,
  new_tier TEXT,
  stripe_event_id TEXT,
  stripe_event_type TEXT,
  payload JSONB, -- Full Stripe event payload
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_subscription_events_user ON subscription_events(user_id, created_at DESC);
CREATE INDEX idx_subscription_events_type ON subscription_events(event_type, created_at DESC);
```

---

#### Task 1.1.6: Update `tools` table with tier requirements
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 1 hour
- **Priority:** P1
- **Files:** Create `/supabase/migrations/[timestamp]_add_tool_tier_requirements.sql`

**Description:**
Add subscription tier requirements to existing `tools` table.

**Acceptance Criteria:**
- [ ] Add `required_tier` column (subscription_tier enum)
- [ ] Add `enforcement_tier` column (enforcement_tier enum)
- [ ] Backfill existing tools with default values
- [ ] Update RLS policies to check subscription status

**Migration:**
```sql
ALTER TABLE tools
  ADD COLUMN required_tier subscription_tier DEFAULT 'basic',
  ADD COLUMN enforcement_tier enforcement_tier DEFAULT 'tier_2_api',
  ADD COLUMN is_pro_only BOOLEAN DEFAULT false;

-- Backfill: mark certain tools as pro-only
UPDATE tools SET required_tier = 'pro', is_pro_only = true
WHERE title IN ('Advanced VSL Generator', 'Brand Voice Analyzer', 'Competitor Intelligence');
```

---

#### Task 1.1.7: Create entitlements RLS policies
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 3 hours
- **Priority:** P0
- **Files:** Same migration as 1.1.1
- **Dependencies:** Tasks 1.1.1 through 1.1.6

**Description:**
Secure all entitlement tables with appropriate row-level security.

**Acceptance Criteria:**
- [ ] `benefit_templates`: Admin read/write, users read-only
- [ ] `entitlements`: Users read own, admin read all
- [ ] `license_issue_log`: Users read own, admin read all
- [ ] `payment_history`: Users read own, admin read all
- [ ] `subscription_events`: Admin read-only
- [ ] All policies tested with test users

**Example Policies:**
```sql
-- benefit_templates
ALTER TABLE benefit_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view benefit templates" ON benefit_templates
  FOR SELECT USING (true);

CREATE POLICY "Only admins can manage benefit templates" ON benefit_templates
  FOR ALL USING (has_role(auth.uid(), 'admin'));

-- entitlements
ALTER TABLE entitlements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own entitlements" ON entitlements
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all entitlements" ON entitlements
  FOR SELECT USING (has_role(auth.uid(), 'admin'));
```

---

### Epic 1.2: Helper Functions & Triggers

#### Task 1.2.1: Create `get_user_entitlements` function
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 2 hours
- **Priority:** P1
- **Files:** Create `/supabase/migrations/[timestamp]_create_entitlement_functions.sql`
- **Dependencies:** Epic 1.1

**Description:**
Helper function to fetch all active entitlements for a user.

**Acceptance Criteria:**
- [ ] Function returns all active entitlements with tool details
- [ ] Filters expired entitlements
- [ ] Includes benefit template info
- [ ] Returns JSON array
- [ ] Optimized query with proper joins

**Implementation:**
```sql
CREATE OR REPLACE FUNCTION get_user_entitlements(p_user_id UUID)
RETURNS TABLE (
  tool_name TEXT,
  enforcement_tier TEXT,
  status TEXT,
  valid_until TIMESTAMPTZ,
  partner_status TEXT,
  metadata JSONB
)
LANGUAGE SQL
STABLE
AS $$
  SELECT
    e.tool_name,
    e.enforcement_tier::TEXT,
    e.status::TEXT,
    e.valid_until,
    e.partner_status,
    e.metadata
  FROM entitlements e
  WHERE e.user_id = p_user_id
    AND e.status = 'active'
    AND (e.valid_until IS NULL OR e.valid_until > now())
  ORDER BY e.tool_name;
$$;
```

---

#### Task 1.2.2: Create `check_tool_access` function
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 3 hours
- **Priority:** P0
- **Files:** Same migration as 1.2.1
- **Dependencies:** Task 1.2.1

**Description:**
Critical function to verify if a user has access to a specific tool.

**Acceptance Criteria:**
- [ ] Function accepts `user_id` and `tool_name`
- [ ] Returns boolean + reason (has_access, reason)
- [ ] Checks subscription status
- [ ] Checks entitlement validity
- [ ] Checks tier requirements
- [ ] Fast execution (< 10ms)

**Implementation:**
```sql
CREATE OR REPLACE FUNCTION check_tool_access(
  p_user_id UUID,
  p_tool_name TEXT
) RETURNS JSONB
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_has_active_sub BOOLEAN;
  v_has_entitlement BOOLEAN;
  v_required_tier subscription_tier;
  v_user_tier subscription_tier;
BEGIN
  -- Check if user has active subscription
  SELECT EXISTS (
    SELECT 1 FROM user_subscriptions
    WHERE user_id = p_user_id AND status = 'active'
  ) INTO v_has_active_sub;

  IF NOT v_has_active_sub THEN
    RETURN jsonb_build_object(
      'has_access', false,
      'reason', 'no_active_subscription'
    );
  END IF;

  -- Get required tier for tool
  SELECT required_tier INTO v_required_tier
  FROM tools WHERE title = p_tool_name OR id::TEXT = p_tool_name;

  -- Get user's current tier
  SELECT subscription_tier INTO v_user_tier
  FROM user_subscriptions
  WHERE user_id = p_user_id AND status = 'active'
  ORDER BY created_at DESC LIMIT 1;

  -- Check if tier is sufficient (simplified, extend with tier hierarchy)
  IF v_user_tier >= v_required_tier THEN
    RETURN jsonb_build_object(
      'has_access', true,
      'reason', 'valid_subscription'
    );
  ELSE
    RETURN jsonb_build_object(
      'has_access', false,
      'reason', 'insufficient_tier',
      'required_tier', v_required_tier,
      'current_tier', v_user_tier
    );
  END IF;
END;
$$;
```

---

#### Task 1.2.3: Create trigger to update `updated_at` timestamps
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 1 hour
- **Priority:** P2
- **Files:** Same migration as 1.2.1

**Description:**
Auto-update `updated_at` column on record changes.

**Acceptance Criteria:**
- [ ] Generic trigger function created
- [ ] Applied to all new tables
- [ ] Tested with updates

---

## Phase 2: Stripe Integration
**Status:** 🔴 Not Started | **Priority:** P0 - Critical | **Effort:** 7 days

Complete the Stripe payment flow from checkout to subscription management.

### Epic 2.1: Checkout Flow

#### Task 2.1.1: Create Stripe checkout session Edge Function
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 4 hours
- **Priority:** P0
- **Files:** Create `/supabase/functions/create-checkout-session/index.ts`

**Description:**
Backend endpoint to initiate Stripe checkout for subscription purchases.

**Acceptance Criteria:**
- [ ] Edge function created with proper CORS
- [ ] Accepts parameters: `price_id`, `success_url`, `cancel_url`
- [ ] Verifies user is authenticated
- [ ] Creates Stripe checkout session with metadata
- [ ] Returns session ID and URL
- [ ] Handles errors gracefully
- [ ] Prevents duplicate subscriptions

**Implementation Outline:**
```typescript
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!);

Deno.serve(async (req) => {
  const supabaseClient = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: req.headers.get('Authorization')! } } }
  );

  const { data: { user } } = await supabaseClient.auth.getUser();
  if (!user) return new Response('Unauthorized', { status: 401 });

  const { price_id, success_url, cancel_url } = await req.json();

  // Check if user already has active subscription
  const { data: existingSub } = await supabaseClient
    .from('user_subscriptions')
    .select('id')
    .eq('user_id', user.id)
    .eq('status', 'active')
    .single();

  if (existingSub) {
    return new Response(
      JSON.stringify({ error: 'User already has an active subscription' }),
      { status: 400 }
    );
  }

  const session = await stripe.checkout.sessions.create({
    customer_email: user.email,
    mode: 'subscription',
    line_items: [{ price: price_id, quantity: 1 }],
    success_url,
    cancel_url,
    metadata: {
      user_id: user.id,
      user_email: user.email,
    },
    subscription_data: {
      metadata: {
        user_id: user.id,
      },
    },
  });

  return new Response(
    JSON.stringify({ session_id: session.id, url: session.url }),
    { headers: { 'Content-Type': 'application/json' } }
  );
});
```

---

#### Task 2.1.2: Create frontend checkout component
- **Status:** 🔴 Not Started
- **Assignee:** Frontend Dev
- **Effort:** 6 hours
- **Priority:** P0
- **Files:** Create `/src/components/subscription/CheckoutButton.tsx`
- **Dependencies:** Task 2.1.1

**Description:**
React component to initiate Stripe checkout flow.

**Acceptance Criteria:**
- [ ] Component accepts `priceId` prop
- [ ] Calls `create-checkout-session` function
- [ ] Redirects to Stripe Checkout
- [ ] Shows loading state during API call
- [ ] Handles errors with user-friendly messages
- [ ] Integrates with existing UI design (Shadcn)
- [ ] Disabled if user already subscribed

**Example Component:**
```tsx
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

export function CheckoutButton({ priceId, children }) {
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const handleCheckout = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke(
        'create-checkout-session',
        {
          body: {
            price_id: priceId,
            success_url: `${window.location.origin}/subscription/success`,
            cancel_url: `${window.location.origin}/subscription/canceled`,
          },
        }
      );

      if (error) throw error;
      window.location.href = data.url;
    } catch (error) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button onClick={handleCheckout} disabled={loading}>
      {loading ? 'Loading...' : children}
    </Button>
  );
}
```

---

#### Task 2.1.3: Create pricing page
- **Status:** 🔴 Not Started
- **Assignee:** Frontend Dev
- **Effort:** 8 hours
- **Priority:** P1
- **Files:** Create `/src/pages/Pricing.tsx`
- **Dependencies:** Task 2.1.2

**Description:**
Public-facing pricing page displaying subscription tiers and features.

**Acceptance Criteria:**
- [ ] Page created with responsive design
- [ ] Shows all subscription tiers (Basic, Pro, Elite, Beast)
- [ ] Feature comparison table
- [ ] Pricing displayed (monthly/annual toggle)
- [ ] "Subscribe" buttons use CheckoutButton component
- [ ] Shows "Current Plan" for authenticated users
- [ ] Links to pricing page added to navigation
- [ ] SEO metadata included

**Features to Highlight:**
- Basic: Community access, templates
- Pro: All basic + PRO toolkit (renewable benefits)
- Elite: All pro + advanced tools
- Beast: All features + priority support

---

#### Task 2.1.4: Create checkout success page
- **Status:** 🔴 Not Started
- **Assignee:** Frontend Dev
- **Effort:** 3 hours
- **Priority:** P1
- **Files:** Create `/src/pages/subscription/Success.tsx`
- **Dependencies:** Task 2.1.1

**Description:**
Post-checkout success page with onboarding instructions.

**Acceptance Criteria:**
- [ ] Page displays success message
- [ ] Shows what happens next
- [ ] Link to Member Portal
- [ ] Email notification mentioned
- [ ] CTA to explore features
- [ ] Checks if subscription is actually active (poll webhook processing)

---

#### Task 2.1.5: Create checkout cancel page
- **Status:** 🔴 Not Started
- **Assignee:** Frontend Dev
- **Effort:** 2 hours
- **Priority:** P2
- **Files:** Create `/src/pages/subscription/Canceled.tsx`

**Description:**
Page shown when user cancels checkout.

**Acceptance Criteria:**
- [ ] Friendly message
- [ ] Option to try again (back to pricing)
- [ ] Feedback form (optional)

---

#### Task 2.1.6: Update Stripe webhook to log payment events
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 3 hours
- **Priority:** P1
- **Files:** [supabase/functions/stripe-webhook/index.ts](supabase/functions/stripe-webhook/index.ts)
- **Dependencies:** Task 1.1.4 (payment_history table)

**Description:**
Update existing webhook to write to `payment_history` and `subscription_events` tables.

**Acceptance Criteria:**
- [ ] `invoice.paid` events saved to `payment_history`
- [ ] All subscription events logged to `subscription_events`
- [ ] Webhook payload stored in events table
- [ ] Error handling for database writes

---

### Epic 2.2: Subscription Management

#### Task 2.2.1: Create `get-subscription-status` Edge Function
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 2 hours
- **Priority:** P1
- **Files:** Create `/supabase/functions/get-subscription-status/index.ts`

**Description:**
API endpoint to fetch user's current subscription details.

**Acceptance Criteria:**
- [ ] Function returns subscription tier, status, renewal date
- [ ] Returns entitlements list
- [ ] Returns payment history
- [ ] Only accessible by authenticated user or admin
- [ ] Returns 404 if no subscription

**Response Format:**
```json
{
  "subscription": {
    "tier": "pro",
    "status": "active",
    "current_period_end": "2025-12-05T00:00:00Z",
    "cancel_at_period_end": false
  },
  "entitlements": [
    {
      "tool_name": "Revan AI",
      "status": "active",
      "enforcement_tier": "tier_3_sso"
    }
  ],
  "recent_payments": [...]
}
```

---

#### Task 2.2.2: Create `cancel-subscription` Edge Function
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 3 hours
- **Priority:** P1
- **Files:** Create `/supabase/functions/cancel-subscription/index.ts`

**Description:**
Allow users to cancel their subscription (at period end).

**Acceptance Criteria:**
- [ ] Function cancels Stripe subscription
- [ ] Sets `cancel_at_period_end = true`
- [ ] Updates `user_subscriptions` table
- [ ] Logs event to `subscription_events`
- [ ] Returns confirmation message
- [ ] Sends confirmation email

**Implementation:**
```typescript
const subscription = await stripe.subscriptions.update(subscriptionId, {
  cancel_at_period_end: true,
});

await supabase
  .from('user_subscriptions')
  .update({ cancel_at_period_end: true, updated_at: new Date() })
  .eq('stripe_subscription_id', subscriptionId);
```

---

#### Task 2.2.3: Integrate Stripe Customer Portal
- **Status:** 🔴 Not Started
- **Assignee:** Backend/Frontend Dev
- **Effort:** 4 hours
- **Priority:** P2
- **Files:** Create `/supabase/functions/create-portal-session/index.ts` + frontend component

**Description:**
Use Stripe's hosted Customer Portal for payment method updates, invoices, etc.

**Acceptance Criteria:**
- [ ] Edge function creates portal session
- [ ] Frontend button redirects to portal
- [ ] Portal configured in Stripe dashboard
- [ ] Returns to Member Portal after completion

**Edge Function:**
```typescript
const session = await stripe.billingPortal.sessions.create({
  customer: stripeCustomerId,
  return_url: `${Deno.env.get('APP_URL')}/member-portal`,
});

return new Response(JSON.stringify({ url: session.url }));
```

---

## Phase 3: Entitlements Broker (Core System)
**Status:** 🔴 Not Started | **Priority:** P1 - High | **Effort:** 10 days

Implement the entitlements provisioning system that syncs PRO status to tool access.

### Epic 3.1: Entitlement Provisioning

#### Task 3.1.1: Create entitlement provisioning engine
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 12 hours
- **Priority:** P0
- **Files:** Create `/supabase/functions/provision-entitlements/index.ts`

**Description:**
Core logic to grant/revoke tool access based on subscription status. Triggered by webhook.

**Acceptance Criteria:**
- [ ] Function accepts `user_id` and `action` (provision/deprovision)
- [ ] Reads `benefit_templates` for user's tier
- [ ] Creates/updates `entitlements` records
- [ ] Handles each enforcement tier differently:
  - **Tier 3 (SSO):** Generates JWT, stores in metadata
  - **Tier 2 (API):** Calls partner API to provision seat
  - **Tier 1 (Renewable):** Issues monthly license code
  - **Tier 0 (Perk):** Creates coupon/discount record
- [ ] Logs all actions
- [ ] Idempotent (safe to call multiple times)
- [ ] Handles API failures gracefully (retry mechanism)

**Architecture:**
```typescript
async function provisionEntitlements(userId: string, subscriptionTier: string) {
  const templates = await getBenefitTemplatesForTier(subscriptionTier);

  for (const template of templates) {
    switch (template.enforcement_tier) {
      case 'tier_3_sso':
        await provisionSSO(userId, template);
        break;
      case 'tier_2_api':
        await provisionAPI(userId, template);
        break;
      case 'tier_1_renewable':
        await issueRenewableLicense(userId, template);
        break;
      case 'tier_0_perk':
        await issuePerk(userId, template);
        break;
    }
  }
}
```

---

#### Task 3.1.2: Implement Tier 3 (SSO/Gateway) provisioning
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 8 hours
- **Priority:** P0
- **Files:** Same as 3.1.1
- **Dependencies:** Task 3.1.1

**Description:**
For tools you fully control (Revan, GHL integrations), provision access via short-lived JWT.

**Acceptance Criteria:**
- [ ] Generate signed JWT with user info + tool access
- [ ] JWT expires in 24 hours
- [ ] Store JWT in `entitlements.metadata`
- [ ] Create SSO redirect endpoint that validates JWT
- [ ] On subscription cancel, invalidate JWT
- [ ] Implement JWT refresh mechanism

**JWT Payload:**
```json
{
  "user_id": "uuid",
  "email": "user@example.com",
  "tool_name": "Revan AI",
  "tier": "pro",
  "exp": 1733529600
}
```

---

#### Task 3.1.3: Implement Tier 2 (API Seat Control) provisioning
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 10 hours
- **Priority:** P1
- **Files:** Same as 3.1.1
- **Dependencies:** Task 3.1.1

**Description:**
For partners with APIs (e.g., CloseBot if API available), provision seats via API.

**Acceptance Criteria:**
- [ ] Partner API client created for each tool
- [ ] On provision: Call partner API to add user
- [ ] Store partner's user ID in `entitlements.partner_ref`
- [ ] On revoke: Call partner API to remove user
- [ ] Handle API errors (log, set `entitlements.error_message`)
- [ ] Implement retry logic (exponential backoff)
- [ ] Admin UI to manually retry failed provisions

**Example Flow:**
```typescript
async function provisionAPI(userId: string, template: BenefitTemplate) {
  const partnerConfig = template.partner_config;

  try {
    const response = await fetch(partnerConfig.api_url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${partnerConfig.api_key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: user.email,
        plan: template.subscription_tier,
      }),
    });

    const { user_id: partnerUserId } = await response.json();

    await createEntitlement({
      user_id: userId,
      tool_name: template.tool_name,
      enforcement_tier: 'tier_2_api',
      partner_ref: partnerUserId,
      status: 'active',
    });
  } catch (error) {
    await logProvisioningError(userId, template.tool_name, error);
  }
}
```

---

#### Task 3.1.4: Implement Tier 1 (Renewable License) provisioning
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 6 hours
- **Priority:** P1
- **Files:** Same as 3.1.1
- **Dependencies:** Task 3.1.1

**Description:**
For tools without APIs, issue monthly renewable codes/tokens.

**Acceptance Criteria:**
- [ ] Generate unique license code (UUID or signed token)
- [ ] Set expiration to end of billing period
- [ ] Store in `license_issue_log`
- [ ] Create entitlement with `valid_until`
- [ ] On renewal, generate new code
- [ ] On cancel, do NOT generate next month's code
- [ ] User can retrieve current code from Member Portal

**License Types:**
- **Coupon code:** For partner tools with promo code support
- **JWT token:** For tools that can validate your signature
- **API key:** For tools you proxy through your backend

---

#### Task 3.1.5: Implement Tier 0 (Perk/Discount) provisioning
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 4 hours
- **Priority:** P2
- **Files:** Same as 3.1.1

**Description:**
For tools with no integration, provide member-only perks.

**Acceptance Criteria:**
- [ ] Create entitlement record with perk details
- [ ] Store discount code or instructions in metadata
- [ ] Show in Member Portal as "Member Perk"
- [ ] No access guarantee, just benefit while subscribed

---

#### Task 3.1.6: Wire provisioning into Stripe webhook
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 4 hours
- **Priority:** P0
- **Files:** [supabase/functions/stripe-webhook/index.ts](supabase/functions/stripe-webhook/index.ts)
- **Dependencies:** Task 3.1.1

**Description:**
Trigger entitlement provisioning on subscription events.

**Acceptance Criteria:**
- [ ] On `checkout.session.completed`: Call `provision-entitlements`
- [ ] On `invoice.payment_succeeded`: Renew entitlements
- [ ] On `customer.subscription.updated`: Update entitlements
- [ ] On `customer.subscription.deleted`: Deprovision entitlements
- [ ] On `invoice.payment_failed`: Pause entitlements (grace period)
- [ ] Handle async provisioning (don't block webhook response)

**Implementation Pattern:**
```typescript
// In webhook handler
case 'checkout.session.completed':
  // ... create subscription record

  // Trigger provisioning (async)
  await supabase.functions.invoke('provision-entitlements', {
    body: { user_id: userId, action: 'provision', tier: subscriptionTier }
  });
  break;
```

---

### Epic 3.2: Entitlement Renewal

#### Task 3.2.1: Create monthly renewal cron job
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 6 hours
- **Priority:** P1
- **Files:** Create `/supabase/functions/renew-entitlements/index.ts`

**Description:**
Scheduled function to renew Tier 1 licenses and check entitlement validity.

**Acceptance Criteria:**
- [ ] Edge Function triggered daily via cron
- [ ] Queries entitlements expiring within 7 days
- [ ] For active subscriptions, issues new licenses
- [ ] Expires old licenses
- [ ] Updates `entitlements.valid_until`
- [ ] Sends email notification with new codes
- [ ] Logs renewal events

**Cron Setup:**
```bash
# In Supabase dashboard or config.toml
# Schedule: 0 0 * * * (daily at midnight)
```

**Logic:**
```typescript
const expiringEntitlements = await supabase
  .from('entitlements')
  .select('*, user_subscriptions!inner(*)')
  .eq('enforcement_tier', 'tier_1_renewable')
  .eq('status', 'active')
  .lte('valid_until', new Date(Date.now() + 7 * 24 * 60 * 60 * 1000))
  .eq('user_subscriptions.status', 'active');

for (const entitlement of expiringEntitlements) {
  if (!entitlement.user_subscriptions.cancel_at_period_end) {
    await issueRenewableLicense(entitlement.user_id, entitlement);
  }
}
```

---

#### Task 3.2.2: Create entitlement expiration job
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 3 hours
- **Priority:** P1
- **Files:** Same as 3.2.1

**Description:**
Mark expired entitlements as inactive.

**Acceptance Criteria:**
- [ ] Runs daily via cron
- [ ] Finds entitlements where `valid_until < now()`
- [ ] Sets `status = 'expired'`
- [ ] Logs expiration events
- [ ] Sends "renew your subscription" email if subscription also expired

---

#### Task 3.2.3: Implement grace period for payment failures
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 4 hours
- **Priority:** P1
- **Files:** Update [stripe-webhook/index.ts](supabase/functions/stripe-webhook/index.ts)

**Description:**
Don't immediately revoke access when payment fails; give 7-day grace period.

**Acceptance Criteria:**
- [ ] On `invoice.payment_failed`: Set subscription to `past_due`
- [ ] Set entitlements to `status = 'paused'`
- [ ] Do NOT deprovision yet
- [ ] After 7 days in `past_due`, deprovision
- [ ] Send dunning emails (reminder to update payment)
- [ ] If payment succeeds within grace period, reactivate

---

#### Task 3.2.4: Create entitlement sync check function
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 4 hours
- **Priority:** P2
- **Files:** Create `/supabase/functions/sync-entitlement-status/index.ts`

**Description:**
For Tier 2 (API) tools, periodically verify status with partner API.

**Acceptance Criteria:**
- [ ] Runs weekly via cron
- [ ] For each Tier 2 entitlement, calls partner API
- [ ] Compares partner status with local status
- [ ] Corrects discrepancies
- [ ] Logs sync results
- [ ] Alerts admin on mismatches

---

## Phase 4: Tier Enforcement (Implementation)
**Status:** 🔴 Not Started | **Priority:** P1 - High | **Effort:** 8 days

Lock down features based on subscription tier and entitlements.

### Epic 4.1: Access Control Middleware

#### Task 4.1.1: Create `enforce_tool_access` RLS policy function
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 4 hours
- **Priority:** P0
- **Files:** Create `/supabase/migrations/[timestamp]_add_tool_access_enforcement.sql`

**Description:**
Database-level enforcement of tool access based on entitlements.

**Acceptance Criteria:**
- [ ] Function `has_tool_access(user_id, tool_name)` returns boolean
- [ ] Checks `user_subscriptions` status
- [ ] Checks `entitlements` for specific tool
- [ ] Used in RLS policies on `tools` table
- [ ] Performance optimized (indexed queries)

**Implementation:**
```sql
CREATE OR REPLACE FUNCTION has_tool_access(p_user_id UUID, p_tool_name TEXT)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM entitlements e
    JOIN user_subscriptions us ON e.user_id = us.user_id
    WHERE e.user_id = p_user_id
      AND e.tool_name = p_tool_name
      AND e.status = 'active'
      AND us.status = 'active'
      AND (e.valid_until IS NULL OR e.valid_until > now())
  );
$$;
```

---

#### Task 4.1.2: Update `tools` table RLS policies
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 3 hours
- **Priority:** P0
- **Files:** Same migration as 4.1.1
- **Dependencies:** Task 4.1.1

**Description:**
Enforce tier requirements on tools table.

**Acceptance Criteria:**
- [ ] SELECT policy checks `is_pro_only` and subscription status
- [ ] Pro-only tools hidden from free users
- [ ] Policy uses `has_tool_access()` function
- [ ] Admins bypass restrictions

**Policy:**
```sql
CREATE POLICY "Users can only see tools they have access to" ON tools
  FOR SELECT
  USING (
    NOT is_pro_only
    OR has_role(auth.uid(), 'admin')
    OR has_tool_access(auth.uid(), title)
  );
```

---

#### Task 4.1.3: Create React hook for access checking
- **Status:** 🔴 Not Started
- **Assignee:** Frontend Dev
- **Effort:** 3 hours
- **Priority:** P0
- **Files:** Create `/src/hooks/useToolAccess.ts`

**Description:**
Frontend hook to check if user has access to a tool.

**Acceptance Criteria:**
- [ ] Hook accepts `tool_name` parameter
- [ ] Queries `get_user_entitlements` RPC
- [ ] Returns `{ hasAccess, isLoading, reason }`
- [ ] Caches results via React Query
- [ ] Invalidates cache on subscription changes

**Implementation:**
```typescript
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export function useToolAccess(toolName: string) {
  return useQuery({
    queryKey: ['toolAccess', toolName],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('check_tool_access', {
        p_user_id: (await supabase.auth.getUser()).data.user?.id,
        p_tool_name: toolName,
      });

      if (error) throw error;
      return data as { has_access: boolean; reason: string };
    },
  });
}
```

---

#### Task 4.1.4: Create `<FeatureGate>` component
- **Status:** 🔴 Not Started
- **Assignee:** Frontend Dev
- **Effort:** 4 hours
- **Priority:** P1
- **Files:** Create `/src/components/subscription/FeatureGate.tsx`
- **Dependencies:** Task 4.1.3

**Description:**
Reusable component to wrap features that require PRO access.

**Acceptance Criteria:**
- [ ] Component accepts `toolName` and `children`
- [ ] Uses `useToolAccess` hook
- [ ] Shows upgrade prompt if no access
- [ ] Renders children if has access
- [ ] Shows loading state
- [ ] Customizable fallback UI

**Usage:**
```tsx
<FeatureGate toolName="Advanced VSL Generator">
  <VSLGeneratorForm />
</FeatureGate>

// User without access sees:
<UpgradePrompt feature="Advanced VSL Generator" />
```

---

#### Task 4.1.5: Wrap existing pro features with `<FeatureGate>`
- **Status:** 🔴 Not Started
- **Assignee:** Frontend Dev
- **Effort:** 6 hours
- **Priority:** P1
- **Files:** Various feature components
- **Dependencies:** Task 4.1.4

**Description:**
Audit all features and wrap appropriate ones with access control.

**Acceptance Criteria:**
- [ ] Identify all pro-only features (see task 4.1.6 for list)
- [ ] Wrap with `<FeatureGate>` component
- [ ] Test access with free and pro accounts
- [ ] Ensure navigation hides gated features
- [ ] Update feature documentation

---

#### Task 4.1.6: Define feature-to-tier mapping
- **Status:** 🔴 Not Started
- **Assignee:** Product + Backend Dev
- **Effort:** 4 hours
- **Priority:** P0
- **Files:** Create `/docs/FEATURE_TIER_MAPPING.md` + seed data migration

**Description:**
Document and implement which features are available at each tier.

**Acceptance Criteria:**
- [ ] Markdown document created listing all features
- [ ] Each feature assigned to tier (basic, pro, elite, beast)
- [ ] Database seeded with `benefit_templates` for each tier
- [ ] Enforcement tier assigned to each feature
- [ ] Reviewed with stakeholders

**Example Mapping:**
```markdown
# Feature Tier Mapping

## Basic Tier (Free)
- Basic prompt templates
- Community access
- 5 prompts/month limit

## Pro Tier ($X/month)
- All basic features
- Unlimited prompts
- VSL Generator (Tier 1 - Renewable license)
- Email Sequence Builder (Tier 3 - SSO)
- Brand Voice Analyzer (Tier 3 - SSO)
- Competitor Intelligence (Tier 2 - API if available, else Tier 1)

## Elite Tier ($Y/month)
- All pro features
- Revan AI (Tier 3 - SSO)
- Advanced Analytics
- Priority support

## Beast Tier ($Z/month)
- All elite features
- Workspaces (team collaboration)
- Custom integrations
- Dedicated account manager
```

---

### Epic 4.2: Usage Limits & Quotas

#### Task 4.2.1: Implement token/usage tracking per tier
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 6 hours
- **Priority:** P2
- **Files:** Create `/supabase/migrations/[timestamp]_add_usage_quotas.sql`

**Description:**
Add quota limits to subscription tiers and enforce them.

**Acceptance Criteria:**
- [ ] Add `monthly_token_limit` to `user_subscriptions`
- [ ] Add `current_month_tokens` to `user_subscriptions`
- [ ] Function to increment usage on each AI call
- [ ] Function to check if quota exceeded
- [ ] Reset counters monthly (via cron or on invoice.paid)
- [ ] Show usage in Member Portal

**Quota Tiers:**
```sql
INSERT INTO subscription_tier_config (tier, monthly_token_limit, monthly_prompt_limit) VALUES
  ('basic', 50000, 10),
  ('pro', 500000, 100),
  ('elite', 2000000, 500),
  ('beast', NULL, NULL); -- unlimited
```

---

#### Task 4.2.2: Add quota checking to tool endpoints
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 4 hours
- **Priority:** P2
- **Files:** Update `/supabase/functions/tool-chat/index.ts` and similar functions
- **Dependencies:** Task 4.2.1

**Description:**
Before processing AI requests, check if user has quota remaining.

**Acceptance Criteria:**
- [ ] All AI generation endpoints check quota
- [ ] Return 429 (Too Many Requests) if exceeded
- [ ] Error message includes upgrade prompt
- [ ] Frontend displays quota warnings at 80% usage
- [ ] Admins exempt from quotas

---

## Phase 5: Member Portal (UX)
**Status:** 🔴 Not Started | **Priority:** P2 - Medium | **Effort:** 7 days

Build user-facing dashboard for subscription and entitlement management.

### Epic 5.1: Member Portal Page

#### Task 5.1.1: Create Member Portal main page
- **Status:** 🔴 Not Started
- **Assignee:** Frontend Dev
- **Effort:** 8 hours
- **Priority:** P1
- **Files:** Create `/src/pages/MemberPortal.tsx`

**Description:**
Central dashboard for users to manage their subscription and tool access.

**Acceptance Criteria:**
- [ ] Page shows subscription status (tier, renewal date, billing)
- [ ] Lists all entitlements with status chips
- [ ] Shows usage stats (tokens, prompts remaining)
- [ ] Link to Stripe Customer Portal
- [ ] Link to cancel subscription
- [ ] Responsive design (mobile-friendly)
- [ ] Integrates with existing auth/layout

**Layout Sections:**
1. **Subscription Overview:** Tier, status, next billing date
2. **Your Toolkit:** List of tools with access status
3. **Usage:** Current month stats
4. **Billing:** Payment method, invoice history
5. **Actions:** Manage billing, cancel, upgrade

---

#### Task 5.1.2: Create entitlement cards component
- **Status:** 🔴 Not Started
- **Assignee:** Frontend Dev
- **Effort:** 6 hours
- **Priority:** P1
- **Files:** Create `/src/components/subscription/EntitlementCard.tsx`
- **Dependencies:** Task 5.1.1

**Description:**
Reusable card component to display tool entitlements.

**Acceptance Criteria:**
- [ ] Card shows tool name, description, logo
- [ ] Status badge (Active, Paused, Expired)
- [ ] For Tier 3: "Open App" button (SSO redirect)
- [ ] For Tier 2: "Open App" button (external link)
- [ ] For Tier 1: "Get Access Code" button (reveals code)
- [ ] For Tier 0: "View Perk" button (shows discount info)
- [ ] Shows expiration date for renewable benefits
- [ ] Disabled state when subscription canceled

**Card Variants by Tier:**
```tsx
// Tier 3 - SSO
<EntitlementCard
  tool="Revan AI"
  status="active"
  tier="tier_3_sso"
  action={<Button>Open App</Button>}
/>

// Tier 1 - Renewable
<EntitlementCard
  tool="CloseBot"
  status="active"
  tier="tier_1_renewable"
  validUntil="2025-12-31"
  action={<Button>Get Code</Button>}
/>
```

---

#### Task 5.1.3: Create license code reveal modal
- **Status:** 🔴 Not Started
- **Assignee:** Frontend Dev
- **Effort:** 4 hours
- **Priority:** P1
- **Files:** Create `/src/components/subscription/LicenseCodeModal.tsx`
- **Dependencies:** Task 5.1.2

**Description:**
Modal to display Tier 1 renewable license codes.

**Acceptance Criteria:**
- [ ] Modal triggered from EntitlementCard
- [ ] Fetches current license code for tool
- [ ] Shows code with copy button
- [ ] Shows expiration date
- [ ] Instructions for redeeming code
- [ ] Warning about code expiration

---

#### Task 5.1.4: Create usage stats component
- **Status:** 🔴 Not Started
- **Assignee:** Frontend Dev
- **Effort:** 5 hours
- **Priority:** P2
- **Files:** Create `/src/components/subscription/UsageStats.tsx`

**Description:**
Display current usage against tier limits.

**Acceptance Criteria:**
- [ ] Progress bars for token usage
- [ ] Progress bars for prompt count
- [ ] Color coding (green → yellow → red as approaching limit)
- [ ] "Upgrade to increase limits" CTA if near limit
- [ ] Shows reset date (next billing cycle)

---

#### Task 5.1.5: Create subscription summary card
- **Status:** 🔴 Not Started
- **Assignee:** Frontend Dev
- **Effort:** 4 hours
- **Priority:** P1
- **Files:** Create `/src/components/subscription/SubscriptionSummary.tsx`
- **Dependencies:** Task 2.2.1 (get-subscription-status)

**Description:**
Card displaying key subscription info.

**Acceptance Criteria:**
- [ ] Shows current tier with badge
- [ ] Renewal date (or "Cancels on [date]")
- [ ] Payment method (last 4 digits)
- [ ] "Manage Billing" button → Stripe Portal
- [ ] "Cancel Subscription" button
- [ ] "Upgrade Plan" button

---

#### Task 5.1.6: Create billing history table
- **Status:** 🔴 Not Started
- **Assignee:** Frontend Dev
- **Effort:** 4 hours
- **Priority:** P2
- **Files:** Create `/src/components/subscription/BillingHistory.tsx`

**Description:**
Table of past invoices and payments.

**Acceptance Criteria:**
- [ ] Queries `payment_history` table
- [ ] Columns: Date, Amount, Status, Invoice
- [ ] Download invoice PDF link
- [ ] Pagination for long histories
- [ ] Filter by year

---

#### Task 5.1.7: Implement SSO gateway for Tier 3 tools
- **Status:** 🔴 Not Started
- **Assignee:** Backend + Frontend Dev
- **Effort:** 8 hours
- **Priority:** P0
- **Files:** Create `/supabase/functions/sso-gateway/index.ts` + frontend route

**Description:**
Secure gateway to redirect users to Tier 3 tools with short-lived JWT.

**Acceptance Criteria:**
- [ ] Endpoint `/sso-gateway?tool=<name>` created
- [ ] Verifies user authentication
- [ ] Checks entitlement for tool
- [ ] Generates short-lived JWT (15 min)
- [ ] Redirects to tool with JWT in query param
- [ ] Tool validates JWT (if tool is internal)
- [ ] Logs access attempts

**Flow:**
1. User clicks "Open App" in Member Portal
2. Frontend calls `/sso-gateway?tool=revan-ai`
3. Backend verifies entitlement, generates JWT
4. Backend redirects to `https://revan.ai4b.com?token=<jwt>`
5. Revan app validates JWT and logs user in

---

#### Task 5.1.8: Add Member Portal link to navigation
- **Status:** 🔴 Not Started
- **Assignee:** Frontend Dev
- **Effort:** 1 hour
- **Priority:** P1
- **Files:** [src/layouts/AppSidebar.tsx](src/layouts/AppSidebar.tsx)

**Description:**
Add "Member Portal" link to main navigation.

**Acceptance Criteria:**
- [ ] Link visible to all authenticated users
- [ ] Shows badge if subscription expiring soon
- [ ] Highlighted when on portal page

---

#### Task 5.1.9: Create onboarding flow for new subscribers
- **Status:** 🔴 Not Started
- **Assignee:** Frontend Dev
- **Effort:** 6 hours
- **Priority:** P2
- **Files:** Create `/src/components/subscription/OnboardingFlow.tsx`

**Description:**
After first subscription, guide user through setting up tools.

**Acceptance Criteria:**
- [ ] Modal or page shown after first payment
- [ ] Highlights available tools
- [ ] Shows how to access each tool
- [ ] Checklist of setup steps
- [ ] Dismissible (saved to user preferences)

---

## Phase 6: Admin Dashboard (Operations)
**Status:** 🔴 Not Started | **Priority:** P2 - Medium | **Effort:** 5 days

Build admin tools to manage subscriptions, entitlements, and troubleshoot issues.

### Epic 6.1: Subscription Management

#### Task 6.1.1: Create admin subscriptions list page
- **Status:** 🔴 Not Started
- **Assignee:** Frontend Dev
- **Effort:** 6 hours
- **Priority:** P1
- **Files:** Create `/src/pages/admin/Subscriptions.tsx`

**Description:**
Admin view of all subscriptions with search, filter, and actions.

**Acceptance Criteria:**
- [ ] Table of all subscriptions
- [ ] Columns: User, Tier, Status, Start Date, Renewal, Actions
- [ ] Search by email/user ID
- [ ] Filter by status (active, canceled, past_due)
- [ ] Filter by tier
- [ ] Export to CSV
- [ ] Pagination

---

#### Task 6.1.2: Create subscription detail page (admin)
- **Status:** 🔴 Not Started
- **Assignee:** Frontend Dev
- **Effort:** 6 hours
- **Priority:** P1
- **Files:** Create `/src/pages/admin/SubscriptionDetail.tsx`

**Description:**
Detailed view of a user's subscription with admin actions.

**Acceptance Criteria:**
- [ ] Shows all subscription info
- [ ] Shows entitlement status per tool
- [ ] Shows payment history
- [ ] Shows sync errors (if any)
- [ ] Actions: Cancel, Refund, Upgrade, Downgrade, Retry Provisioning
- [ ] Audit log of all changes

---

#### Task 6.1.3: Create entitlement troubleshooting panel
- **Status:** 🔴 Not Started
- **Assignee:** Frontend Dev
- **Effort:** 5 hours
- **Priority:** P1
- **Files:** Add to subscription detail page
- **Dependencies:** Task 6.1.2

**Description:**
Admin tools to diagnose and fix entitlement sync issues.

**Acceptance Criteria:**
- [ ] Shows entitlement status for each tool
- [ ] Highlights errors (e.g., partner API failed)
- [ ] "Retry Provisioning" button per tool
- [ ] "Force Sync" button to re-sync all entitlements
- [ ] Shows last sync timestamp
- [ ] Displays error messages from provisioning attempts

---

#### Task 6.1.4: Create benefit templates management page
- **Status:** 🔴 Not Started
- **Assignee:** Frontend Dev
- **Effort:** 6 hours
- **Priority:** P2
- **Files:** Create `/src/pages/admin/BenefitTemplates.tsx`

**Description:**
Admin UI to create/edit benefit templates (tools available per tier).

**Acceptance Criteria:**
- [ ] Table of all benefit templates
- [ ] CRUD operations (create, edit, delete)
- [ ] Form to set: tool, tier, enforcement tier, renewal period
- [ ] Configure partner API settings
- [ ] Test provisioning for a template
- [ ] Activate/deactivate templates

---

#### Task 6.1.5: Create subscription analytics dashboard
- **Status:** 🔴 Not Started
- **Assignee:** Frontend Dev
- **Effort:** 8 hours
- **Priority:** P2
- **Files:** Create `/src/pages/admin/SubscriptionAnalytics.tsx`

**Description:**
High-level metrics for subscription business.

**Acceptance Criteria:**
- [ ] Total active subscriptions
- [ ] MRR (Monthly Recurring Revenue)
- [ ] Churn rate
- [ ] New subscriptions this month
- [ ] Cancellations this month
- [ ] Revenue by tier
- [ ] Charts for trends over time
- [ ] Export data

---

#### Task 6.1.6: Add manual subscription creation (admin)
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 4 hours
- **Priority:** P2
- **Files:** Create `/supabase/functions/admin-create-subscription/index.ts`

**Description:**
Allow admins to grant subscriptions without Stripe (e.g., lifetime deals, comps).

**Acceptance Criteria:**
- [ ] Function restricted to admins only
- [ ] Creates `user_subscriptions` record
- [ ] Sets `subscription_source` to 'manual'
- [ ] Optionally set expiration date
- [ ] Triggers entitlement provisioning
- [ ] Logs action in audit table

---

#### Task 6.1.7: Create refund processing UI
- **Status:** 🔴 Not Started
- **Assignee:** Backend + Frontend Dev
- **Effort:** 6 hours
- **Priority:** P2
- **Files:** Create function + UI in admin panel

**Description:**
Admin tool to issue refunds and cancel subscriptions.

**Acceptance Criteria:**
- [ ] Button in admin subscription detail page
- [ ] Calls Stripe API to issue refund
- [ ] Cancels subscription immediately (or at period end)
- [ ] Deprovisions entitlements
- [ ] Logs refund in `payment_history`
- [ ] Sends confirmation email to user

---

## Phase 7: Testing & Polish
**Status:** 🔴 Not Started | **Priority:** P3 - Normal | **Effort:** 5 days

Comprehensive testing and quality assurance.

### Epic 7.1: Automated Testing

#### Task 7.1.1: Write unit tests for entitlement functions
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 6 hours
- **Priority:** P2
- **Files:** Create tests in `/supabase/functions/_tests/`

**Description:**
Test core entitlement logic in isolation.

**Acceptance Criteria:**
- [ ] Test provisioning for each tier
- [ ] Test deprovisioning
- [ ] Test renewal logic
- [ ] Test quota checking
- [ ] Test access validation
- [ ] Mock partner APIs
- [ ] 80%+ code coverage

---

#### Task 7.1.2: Write integration tests for Stripe webhooks
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 6 hours
- **Priority:** P1

**Description:**
End-to-end tests for webhook processing.

**Acceptance Criteria:**
- [ ] Test `checkout.session.completed` flow
- [ ] Test `invoice.payment_succeeded` flow
- [ ] Test `customer.subscription.deleted` flow
- [ ] Test `invoice.payment_failed` flow
- [ ] Verify database state after each event
- [ ] Test idempotency (duplicate events)
- [ ] Test error handling

---

#### Task 7.1.3: Write frontend tests for access control
- **Status:** 🔴 Not Started
- **Assignee:** Frontend Dev
- **Effort:** 5 hours
- **Priority:** P2
- **Files:** Create tests in `/src/__tests__/`

**Description:**
Test that features are properly gated.

**Acceptance Criteria:**
- [ ] Test `<FeatureGate>` component
- [ ] Test `useToolAccess` hook
- [ ] Test upgrade prompts shown when no access
- [ ] Test tools visible/hidden based on tier
- [ ] Mock Supabase RPC calls

---

#### Task 7.1.4: Create end-to-end test suite
- **Status:** 🔴 Not Started
- **Assignee:** QA + Dev
- **Effort:** 8 hours
- **Priority:** P2

**Description:**
Full user journey tests with Playwright or Cypress.

**Acceptance Criteria:**
- [ ] Test: Sign up → Subscribe → Access tool → Cancel
- [ ] Test: Subscription renewal
- [ ] Test: Payment failure → Grace period → Reactivation
- [ ] Test: Admin creates manual subscription
- [ ] Test: User views Member Portal
- [ ] All tests pass in CI/CD

---

### Epic 7.2: Manual QA & UAT

#### Task 7.2.1: QA checklist for subscription flow
- **Status:** 🔴 Not Started
- **Assignee:** QA
- **Effort:** 8 hours
- **Priority:** P1

**Description:**
Manual testing of entire subscription system.

**Test Cases:**
- [ ] User can view pricing page
- [ ] User can subscribe to Pro tier
- [ ] Checkout redirects to Stripe correctly
- [ ] Webhook processes subscription
- [ ] User sees "PRO" badge after payment
- [ ] User can access pro tools
- [ ] User cannot access elite tools (tier mismatch)
- [ ] User can view Member Portal
- [ ] User can see license codes for Tier 1 tools
- [ ] User can open Tier 3 tools via SSO
- [ ] User can cancel subscription
- [ ] Access revoked at period end
- [ ] Admin can view subscriptions
- [ ] Admin can manually provision tools
- [ ] Emails sent at correct times

---

#### Task 7.2.2: UAT with beta users
- **Status:** 🔴 Not Started
- **Assignee:** Product + QA
- **Effort:** 16 hours (2 days)
- **Priority:** P1

**Description:**
Invite 10-20 beta users to test full system.

**Acceptance Criteria:**
- [ ] Recruit beta users
- [ ] Provide test instructions
- [ ] Users complete full signup/subscribe/use flow
- [ ] Collect feedback via survey
- [ ] Log bugs and issues
- [ ] Fix critical bugs before launch
- [ ] Document known issues for post-launch

---

## Phase 8: Analytics & Monitoring
**Status:** 🔴 Not Started | **Priority:** P3 - Normal | **Effort:** 4 days

Set up observability and business metrics.

### Epic 8.1: Logging & Alerting

#### Task 8.1.1: Set up Stripe webhook monitoring
- **Status:** 🔴 Not Started
- **Assignee:** DevOps
- **Effort:** 3 hours
- **Priority:** P2

**Description:**
Monitor webhook health and alert on failures.

**Acceptance Criteria:**
- [ ] Dashboard shows webhook success/failure rate
- [ ] Alert on 5+ consecutive failures
- [ ] Alert on signature verification failures
- [ ] Log all webhook events to external service (DataDog, Sentry, etc.)
- [ ] Retention policy for logs

---

#### Task 8.1.2: Set up entitlement provisioning monitoring
- **Status:** 🔴 Not Started
- **Assignee:** DevOps
- **Effort:** 3 hours
- **Priority:** P2

**Description:**
Monitor provisioning success rate and alert on issues.

**Acceptance Criteria:**
- [ ] Track provisioning success/failure per tool
- [ ] Alert when failure rate > 10%
- [ ] Alert on partner API downtime
- [ ] Dashboard shows retry queue depth

---

#### Task 8.1.3: Create subscription health check endpoint
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 2 hours
- **Priority:** P2
- **Files:** Create `/supabase/functions/health-check/index.ts`

**Description:**
Endpoint to verify system health for monitoring.

**Acceptance Criteria:**
- [ ] Checks database connectivity
- [ ] Checks Stripe API connectivity
- [ ] Checks partner APIs
- [ ] Returns status codes (200 = healthy, 503 = degraded)
- [ ] Integrated with uptime monitoring (UptimeRobot, Pingdom, etc.)

---

#### Task 8.1.4: Set up revenue tracking
- **Status:** 🔴 Not Started
- **Assignee:** Backend + Data Analyst
- **Effort:** 4 hours
- **Priority:** P2

**Description:**
Track key revenue metrics.

**Acceptance Criteria:**
- [ ] MRR calculation (from active subscriptions)
- [ ] ARR calculation
- [ ] LTV (Lifetime Value) estimate
- [ ] Churn rate calculation
- [ ] Data synced to analytics platform (Mixpanel, Amplitude, etc.)

---

#### Task 8.1.5: Create customer success alerts
- **Status:** 🔴 Not Started
- **Assignee:** Backend Dev
- **Effort:** 3 hours
- **Priority:** P3

**Description:**
Proactive alerts for at-risk customers.

**Acceptance Criteria:**
- [ ] Alert when high-value customer cancels
- [ ] Alert when payment fails 2+ times
- [ ] Alert when user hasn't used any tool in 30 days (churn risk)
- [ ] Send alerts to Slack or email

---

## Post-Launch: Ongoing Maintenance

### Task 9.1: Monthly entitlement audits
- **Recurring Task**
- **Assignee:** Customer Success
- **Effort:** 2 hours/month

**Description:**
Manually verify entitlements are correctly provisioned.

**Checklist:**
- [ ] Sample 10 random subscribers
- [ ] Verify each tool entitlement matches tier
- [ ] Check for orphaned entitlements (subscription canceled but access remains)
- [ ] Fix discrepancies

---

### Task 9.2: Partner API integration updates
- **Ad-hoc Task**
- **Assignee:** Backend Dev

**Description:**
As partners add APIs or change endpoints, update integrations.

**Process:**
1. Partner notifies of API availability
2. Update `benefit_templates` with new `partner_config`
3. Migrate tool from Tier 1 → Tier 2
4. Test provisioning
5. Deploy
6. Notify affected users of improved integration

---

### Task 9.3: New tool additions
- **Ad-hoc Task**
- **Assignee:** Product + Backend Dev

**Description:**
Process for adding new tools to PRO bundle.

**Steps:**
1. Decide enforcement tier (0-3)
2. Create `benefit_template`
3. If Tier 2/3, implement API integration
4. Update pricing/marketing page
5. Provision to all existing PRO subscribers
6. Announce to users

---

## Appendix: Technical Decisions

### Decision Log

#### Decision 1: Use Supabase for entire backend
- **Date:** 2025-11-05
- **Rationale:** Already using Supabase for auth and database; Edge Functions provide serverless backend
- **Alternatives Considered:** Separate Node.js backend, Next.js API routes
- **Trade-offs:** Edge Functions have limitations (no native npm, Deno runtime) but benefit from tight integration

#### Decision 2: Store Stripe data in own database
- **Date:** 2025-11-05
- **Rationale:** Need to query subscriptions without calling Stripe API repeatedly; faster access; backup if Stripe has issues
- **Trade-offs:** Data can get out of sync; must rely on webhooks

#### Decision 3: 4-tier enforcement model
- **Date:** 2025-11-05
- **Rationale:** Different partners have different integration levels; need flexibility
- **Trade-offs:** More complex implementation; users may be confused by different access methods

#### Decision 4: Grace period for payment failures
- **Date:** 2025-11-05
- **Rationale:** Industry best practice; reduces churn from accidental lapses
- **Trade-offs:** Risk of free usage during grace period; more complex state management

---

## Appendix: Environment Variables Required

```bash
# Stripe
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET_LIVE=whsec_...
STRIPE_WEBHOOK_SECRET_TEST=whsec_...

# Supabase (auto-configured)
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...

# App
APP_URL=https://ai4b.com

# Partner APIs (as you add integrations)
CLOSEBOT_API_KEY=...
REVAN_SSO_SECRET=...
```

---

## Appendix: Database ERD

```
┌─────────────────┐         ┌────────────────────┐
│  auth.users     │────────▶│  profiles          │
│  (Supabase)     │         │  - email           │
└─────────────────┘         │  - display_name    │
                            │  - avatar_url      │
                            └──────────┬─────────┘
                                       │
                     ┌─────────────────┼─────────────────┐
                     │                 │                 │
          ┌──────────▼──────────┐ ┌────▼────────────┐ ┌─▼─────────────────┐
          │  user_roles         │ │  user_          │ │  entitlements     │
          │  - role (enum)      │ │  subscriptions  │ │  - tool_name      │
          └─────────────────────┘ │  - tier         │ │  - status         │
                                  │  - status       │ │  - valid_until    │
                                  │  - stripe_sub_id│ │  - partner_ref    │
                                  └────┬────────────┘ └───────────────────┘
                                       │                        │
                              ┌────────▼────────┐    ┌─────────▼──────────┐
                              │  payment_       │    │  license_issue_log │
                              │  history        │    │  - license_code    │
                              │  - amount       │    │  - valid_until     │
                              │  - invoice_url  │    └────────────────────┘
                              └─────────────────┘

┌──────────────────────┐
│  benefit_templates   │
│  - tool_name         │
│  - tier              │
│  - enforcement_tier  │
│  - partner_config    │
└──────────────────────┘
```

---

## Contact & Support

**Project Manager:** [Your Name]
**Tech Lead:** [Backend Dev Name]
**Slack Channel:** #payment-system-implementation
**Docs:** [Link to Notion/Confluence]

---

**Legend:**
- 🔴 Not Started
- 🟡 In Progress
- 🟢 Completed
- ⚠️ Blocked
- ✅ Done & Deployed

**Priority Levels:**
- P0 - Critical (Blocking launch)
- P1 - High (Required for MVP)
- P2 - Medium (Important but not blocking)
- P3 - Normal (Nice to have)
- P4 - Low (Future enhancement)
