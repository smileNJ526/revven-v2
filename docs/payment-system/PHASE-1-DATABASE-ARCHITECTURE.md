# Phase 1: Database Architecture

**Status:** 🔴 Not Started
**Priority:** P0 - Critical
**Duration:** 5 days
**Team:** 1 Backend Developer
**Prerequisites:** Phase 0 complete

---

## Overview

Build the Entitlements Broker database schema that tracks which tools/benefits users have access to based on their subscription tier.

### Goals
- Create `benefit_templates` table (defines what's included in each tier)
- Create `entitlements` table (tracks individual user access)
- Create `license_issue_log` table (audit trail for renewable licenses)
- Create `payment_history` table (invoice tracking)
- Implement helper functions for access checks
- Secure everything with RLS policies

---

## Tasks Breakdown

### Task 1.1: Create benefit_templates table
**Effort:** 3 hours | **Priority:** P0

Create the master definition of which tools are available at each subscription tier.

**Schema:**
```sql
CREATE TYPE enforcement_tier AS ENUM (
  'tier_3_sso',        -- SSO/Gateway (we control)
  'tier_2_api',        -- API Seat Control (partner API)
  'tier_1_renewable',  -- Renewable License (monthly code)
  'tier_0_perk'        -- Perk/Discount (no access guarantee)
);

CREATE TABLE benefit_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tool_id UUID REFERENCES tools(id) ON DELETE CASCADE,
  tool_name TEXT NOT NULL,
  subscription_tier subscription_tier NOT NULL,
  enforcement_tier enforcement_tier NOT NULL,
  renewal_period INTERVAL DEFAULT '1 month',
  issuance_method TEXT, -- 'jwt_token', 'api_key', 'coupon_code', 'sso_redirect'
  partner_config JSONB, -- API endpoints, credentials
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(tool_name, subscription_tier)
);

CREATE INDEX idx_benefit_templates_tier ON benefit_templates(subscription_tier);
CREATE INDEX idx_benefit_templates_active ON benefit_templates(is_active) WHERE is_active = true;
```

**Acceptance Criteria:**
- [ ] Table created with all fields
- [ ] Enum types created
- [ ] Indexes created
- [ ] Sample data inserted for testing

---

### Task 1.2: Create entitlements table
**Effort:** 3 hours | **Priority:** P0

Track each user's actual access to tools.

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
  partner_status TEXT,
  metadata JSONB,
  error_message TEXT,
  retry_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_entitlements_user_status ON entitlements(user_id, status);
CREATE INDEX idx_entitlements_valid_until ON entitlements(valid_until) WHERE status = 'active';
CREATE INDEX idx_entitlements_tool ON entitlements(tool_name);
```

**Acceptance Criteria:**
- [ ] Table created
- [ ] Foreign keys enforced
- [ ] Indexes created
- [ ] Test insert successful

---

### Task 1.3: Create license_issue_log table
**Effort:** 2 hours | **Priority:** P1

Audit log for Tier 1 renewable codes.

**Schema:**
```sql
CREATE TABLE license_issue_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  entitlement_id UUID REFERENCES entitlements(id) ON DELETE CASCADE,
  tool_name TEXT NOT NULL,
  license_type TEXT NOT NULL, -- 'jwt_token', 'coupon_code', 'api_key'
  license_code TEXT NOT NULL,
  issued_at TIMESTAMPTZ DEFAULT now(),
  valid_until TIMESTAMPTZ NOT NULL,
  redeemed_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  metadata JSONB
);

CREATE INDEX idx_license_log_user_tool ON license_issue_log(user_id, tool_name, valid_until);
CREATE INDEX idx_license_log_code ON license_issue_log(license_code);
```

---

### Task 1.4: Create payment_history table
**Effort:** 2 hours | **Priority:** P1

Store Stripe invoice data for user transparency.

**Schema:**
```sql
CREATE TABLE payment_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  subscription_id UUID REFERENCES user_subscriptions(id),
  stripe_invoice_id TEXT UNIQUE NOT NULL,
  stripe_payment_intent_id TEXT,
  amount_paid INTEGER, -- cents
  amount_due INTEGER,
  currency TEXT DEFAULT 'usd',
  status TEXT, -- 'paid', 'open', 'void', 'uncollectible'
  invoice_pdf TEXT,
  hosted_invoice_url TEXT,
  billing_reason TEXT,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_payment_history_user ON payment_history(user_id, created_at DESC);
CREATE INDEX idx_payment_history_invoice ON payment_history(stripe_invoice_id);
```

---

### Task 1.5: Create subscription_events audit log
**Effort:** 2 hours | **Priority:** P2

Comprehensive audit trail.

**Schema:**
```sql
CREATE TABLE subscription_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  subscription_id UUID REFERENCES user_subscriptions(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  event_source TEXT DEFAULT 'stripe',
  old_status TEXT,
  new_status TEXT,
  old_tier TEXT,
  new_tier TEXT,
  stripe_event_id TEXT,
  stripe_event_type TEXT,
  payload JSONB,
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_subscription_events_user ON subscription_events(user_id, created_at DESC);
CREATE INDEX idx_subscription_events_type ON subscription_events(event_type, created_at DESC);
```

---

### Task 1.6: Add tier requirements to tools table
**Effort:** 1 hour | **Priority:** P1

**Migration:**
```sql
ALTER TABLE tools
  ADD COLUMN required_tier subscription_tier DEFAULT 'basic',
  ADD COLUMN enforcement_tier enforcement_tier DEFAULT 'tier_2_api',
  ADD COLUMN is_pro_only BOOLEAN DEFAULT false;

-- Mark certain tools as pro-only
UPDATE tools
SET required_tier = 'pro', is_pro_only = true
WHERE title IN ('Advanced VSL Generator', 'Brand Voice Analyzer');
```

---

### Task 1.7: Create RLS policies
**Effort:** 3 hours | **Priority:** P0

Secure all new tables.

**Policies:**
```sql
-- benefit_templates
ALTER TABLE benefit_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view templates" ON benefit_templates
  FOR SELECT USING (true);

CREATE POLICY "Admins manage templates" ON benefit_templates
  FOR ALL USING (has_role(auth.uid(), 'admin'));

-- entitlements
ALTER TABLE entitlements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own entitlements" ON entitlements
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Admins view all entitlements" ON entitlements
  FOR SELECT USING (has_role(auth.uid(), 'admin'));

-- Similar for other tables...
```

---

### Task 1.8: Create get_user_entitlements function
**Effort:** 2 hours | **Priority:** P1

**Function:**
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

### Task 1.9: Create check_tool_access function
**Effort:** 3 hours | **Priority:** P0

Critical function for access validation.

**Function:**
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
BEGIN
  -- Check active subscription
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

  -- Check entitlement
  SELECT EXISTS (
    SELECT 1 FROM entitlements
    WHERE user_id = p_user_id
      AND tool_name = p_tool_name
      AND status = 'active'
      AND (valid_until IS NULL OR valid_until > now())
  ) INTO v_has_entitlement;

  IF v_has_entitlement THEN
    RETURN jsonb_build_object('has_access', true, 'reason', 'valid_entitlement');
  ELSE
    RETURN jsonb_build_object('has_access', false, 'reason', 'no_entitlement');
  END IF;
END;
$$;
```

---

## Definition of Done

- ✅ All tables created and deployed
- ✅ All indexes created
- ✅ RLS policies tested
- ✅ Helper functions working
- ✅ Sample data inserted for testing
- ✅ Documentation updated

---

## Next Phase

**[Phase 2: Stripe Integration](./PHASE-2-STRIPE-INTEGRATION.md)**
