# Phase 3: Entitlements Broker (Core System)

**Status:** 🔴 Not Started
**Priority:** P1 - High
**Duration:** 10 days
**Team:** 1 Backend Developer
**Prerequisites:** Phases 0, 1, 2 complete

---

## Overview

The heart of the system: automatically provision and revoke tool access based on subscription status.

### 4-Tier Enforcement Model

1. **Tier 3 (SSO/Gateway):** You control the door - short-lived JWT, immediate revocation
2. **Tier 2 (API Seat Control):** Partner API to add/remove seats
3. **Tier 1 (Renewable License):** Monthly codes you issue, expire naturally
4. **Tier 0 (Perk/Discount):** No access promise, just member benefits

---

## Core Tasks

### Task 3.1: Create provisioning engine
**Effort:** 12 hours | **Priority:** P0

**File:** `/supabase/functions/provision-entitlements/index.ts`

**Core Logic:**
```typescript
async function provisionEntitlements(userId: string, subscriptionTier: string) {
  // Get all benefit templates for this tier
  const { data: templates } = await supabase
    .from('benefit_templates')
    .select('*')
    .eq('subscription_tier', subscriptionTier)
    .eq('is_active', true);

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

**Acceptance Criteria:**
- [ ] Function reads `benefit_templates`
- [ ] Routes to correct provisioning handler per tier
- [ ] Creates `entitlements` records
- [ ] Logs all actions
- [ ] Idempotent (safe to re-run)
- [ ] Handles errors gracefully (retry mechanism)

---

### Task 3.2: Implement Tier 3 (SSO) provisioning
**Effort:** 8 hours | **Priority:** P0

For tools you fully control (Revan, internal tools).

**JWT Generation:**
```typescript
async function provisionSSO(userId: string, template: BenefitTemplate) {
  const jwt = await generateToolJWT({
    user_id: userId,
    tool_name: template.tool_name,
    tier: template.subscription_tier,
    exp: Date.now() + 24 * 60 * 60 * 1000, // 24 hours
  });

  await supabase.from('entitlements').insert({
    user_id: userId,
    tool_name: template.tool_name,
    enforcement_tier: 'tier_3_sso',
    status: 'active',
    metadata: { jwt },
  });
}
```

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

**SSO Gateway Endpoint:**
```typescript
// /supabase/functions/sso-gateway/index.ts
Deno.serve(async (req) => {
  const url = new URL(req.url);
  const toolName = url.searchParams.get('tool');

  // Verify user has active entitlement
  const { data: entitlement } = await supabase
    .from('entitlements')
    .select('metadata')
    .eq('user_id', userId)
    .eq('tool_name', toolName)
    .eq('status', 'active')
    .single();

  if (!entitlement) {
    return new Response('Access denied', { status: 403 });
  }

  // Redirect with JWT
  const jwt = entitlement.metadata.jwt;
  return Response.redirect(`https://${toolName}.ai4b.com?token=${jwt}`);
});
```

---

### Task 3.3: Implement Tier 2 (API) provisioning
**Effort:** 10 hours | **Priority:** P1

For partners with APIs (CloseBot if available).

**API Client:**
```typescript
async function provisionAPI(userId: string, template: BenefitTemplate) {
  const partnerConfig = template.partner_config;
  const user = await getUser(userId);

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
        external_id: userId,
      }),
    });

    const { user_id: partnerUserId } = await response.json();

    await supabase.from('entitlements').insert({
      user_id: userId,
      tool_name: template.tool_name,
      enforcement_tier: 'tier_2_api',
      status: 'active',
      partner_ref: partnerUserId,
      partner_status: 'active',
      last_synced_at: new Date(),
    });

  } catch (error) {
    // Log error, set retry flag
    await supabase.from('entitlements').insert({
      user_id: userId,
      tool_name: template.tool_name,
      status: 'active',
      error_message: error.message,
      retry_count: 0,
    });
  }
}
```

**Deprovision (on cancel):**
```typescript
async function deprovisionAPI(entitlement: Entitlement) {
  const template = await getBenefitTemplate(entitlement.benefit_template_id);
  const partnerConfig = template.partner_config;

  await fetch(partnerConfig.api_url + '/' + entitlement.partner_ref, {
    method: 'DELETE',
    headers: { 'Authorization': `Bearer ${partnerConfig.api_key}` },
  });

  await supabase
    .from('entitlements')
    .update({ status: 'revoked', updated_at: new Date() })
    .eq('id', entitlement.id);
}
```

---

### Task 3.4: Implement Tier 1 (Renewable) provisioning
**Effort:** 6 hours | **Priority:** P1

For tools without APIs - issue monthly codes.

**License Code Generation:**
```typescript
import { encode as base64encode } from 'https://deno.land/std/encoding/base64.ts';

async function issueRenewableLicense(userId: string, template: BenefitTemplate) {
  const subscription = await getActiveSubscription(userId);
  const validUntil = subscription.current_period_end;

  // Generate unique license code
  const licenseCode = generateLicenseCode(userId, template.tool_name, validUntil);

  // Store in license log
  await supabase.from('license_issue_log').insert({
    user_id: userId,
    tool_name: template.tool_name,
    license_type: 'monthly_code',
    license_code: licenseCode,
    valid_until: validUntil,
  });

  // Create entitlement
  await supabase.from('entitlements').insert({
    user_id: userId,
    tool_name: template.tool_name,
    enforcement_tier: 'tier_1_renewable',
    status: 'active',
    valid_until: validUntil,
    metadata: { license_code: licenseCode },
  });
}

function generateLicenseCode(userId: string, toolName: string, validUntil: Date): string {
  // Option 1: Simple UUID
  return crypto.randomUUID();

  // Option 2: Signed JWT token
  return signJWT({
    user_id: userId,
    tool: toolName,
    valid_until: validUntil,
  });

  // Option 3: Format like: AI4B-PRO-XXXX-XXXX
  const random = crypto.randomUUID().split('-')[0].toUpperCase();
  return `AI4B-PRO-${random}`;
}
```

**Renewal (monthly):**
```typescript
// Runs via cron job
async function renewExpiring() {
  const expiringEntitlements = await supabase
    .from('entitlements')
    .select('*, user_subscriptions!inner(*)')
    .eq('enforcement_tier', 'tier_1_renewable')
    .eq('status', 'active')
    .lte('valid_until', new Date(Date.now() + 7 * 24 * 60 * 60 * 1000))
    .eq('user_subscriptions.status', 'active')
    .eq('user_subscriptions.cancel_at_period_end', false);

  for (const ent of expiringEntitlements) {
    await issueRenewableLicense(ent.user_id, ent.benefit_template);
  }
}
```

---

### Task 3.5: Implement Tier 0 (Perk) provisioning
**Effort:** 4 hours | **Priority:** P2

For tools with no integration - just store discount info.

```typescript
async function issuePerk(userId: string, template: BenefitTemplate) {
  await supabase.from('entitlements').insert({
    user_id: userId,
    tool_name: template.tool_name,
    enforcement_tier: 'tier_0_perk',
    status: 'active',
    metadata: {
      discount_code: 'AI4B_MEMBER_10',
      instructions: 'Use code at checkout for 10% off',
    },
  });
}
```

---

### Task 3.6: Wire provisioning into webhook
**Effort:** 4 hours | **Priority:** P0

Update [stripe-webhook/index.ts](../../supabase/functions/stripe-webhook/index.ts) to trigger provisioning.

**On `checkout.session.completed`:**
```typescript
case 'checkout.session.completed':
  // ... existing code to create subscription

  // NEW: Trigger provisioning
  await supabase.functions.invoke('provision-entitlements', {
    body: {
      user_id: userId,
      action: 'provision',
      tier: subscriptionTier,
    },
  });
  break;
```

**On `customer.subscription.deleted`:**
```typescript
case 'customer.subscription.deleted':
  // ... update subscription status

  // Deprovision entitlements
  await supabase.functions.invoke('provision-entitlements', {
    body: {
      user_id: userId,
      action: 'deprovision',
    },
  });
  break;
```

---

### Task 3.7: Create monthly renewal cron job
**Effort:** 6 hours | **Priority:** P1

**File:** `/supabase/functions/renew-entitlements/index.ts`

**Cron Schedule:** Daily at midnight
```bash
# In Supabase dashboard: Edge Functions > Cron Jobs
0 0 * * * renew-entitlements
```

**Logic:**
- Find entitlements expiring in 7 days
- Check subscription still active
- Issue new license codes
- Send email with new codes
- Mark old codes as expired

---

### Task 3.8: Implement grace period logic
**Effort:** 4 hours | **Priority:** P1

Don't immediately revoke on payment failure.

**On `invoice.payment_failed`:**
```typescript
// Set subscription to past_due (not canceled)
await supabase
  .from('user_subscriptions')
  .update({ status: 'past_due' })
  .eq('stripe_subscription_id', subscriptionId);

// Pause entitlements (don't revoke yet)
await supabase
  .from('entitlements')
  .update({ status: 'paused' })
  .eq('user_id', userId);

// After 7 days, deprovision
setTimeout(async () => {
  const sub = await getSubscription(userId);
  if (sub.status === 'past_due') {
    await deprovisionEntitlements(userId);
  }
}, 7 * 24 * 60 * 60 * 1000);
```

---

### Task 3.9: Create entitlement sync check
**Effort:** 4 hours | **Priority:** P2

Weekly cron to verify Tier 2 APIs are in sync.

```typescript
async function syncEntitlementStatus() {
  const tier2Entitlements = await supabase
    .from('entitlements')
    .select('*, benefit_templates(*)')
    .eq('enforcement_tier', 'tier_2_api')
    .eq('status', 'active');

  for (const ent of tier2Entitlements) {
    const partnerStatus = await checkPartnerAPI(ent);
    if (partnerStatus !== ent.partner_status) {
      console.warn('Mismatch detected', ent);
      // Update or alert
    }
  }
}
```

---

## Seed Data

### Task 3.10: Create benefit templates for initial tools
**Effort:** 2 hours | **Priority:** P0

**File:** `/supabase/migrations/[timestamp]_seed_benefit_templates.sql`

```sql
-- PRO Tier Tools
INSERT INTO benefit_templates (tool_name, subscription_tier, enforcement_tier, issuance_method, description) VALUES
  ('Revan AI', 'pro', 'tier_3_sso', 'jwt_token', 'AI-powered content assistant'),
  ('VSL Generator', 'pro', 'tier_3_sso', 'jwt_token', 'Video sales letter creator'),
  ('Email Sequences', 'pro', 'tier_3_sso', 'jwt_token', 'Automated email campaigns'),
  ('CloseBot', 'pro', 'tier_1_renewable', 'monthly_code', 'Sales automation tool');

-- Elite Tier Tools
INSERT INTO benefit_templates (tool_name, subscription_tier, enforcement_tier, issuance_method, description) VALUES
  ('Brand Voice Analyzer', 'elite', 'tier_3_sso', 'jwt_token', 'Advanced brand analysis'),
  ('Competitor Intelligence', 'elite', 'tier_2_api', 'api_provision', 'Track competitors');

-- Beast Tier Tools
INSERT INTO benefit_templates (tool_name, subscription_tier, enforcement_tier, issuance_method, description) VALUES
  ('Workspaces', 'beast', 'tier_3_sso', 'jwt_token', 'Team collaboration'),
  ('Custom Integrations', 'beast', 'tier_0_perk', 'manual', 'Contact support for setup');
```

---

## Testing Checklist

- [ ] Subscribe to PRO tier
- [ ] Verify entitlements created for all PRO tools
- [ ] Check Tier 3 JWT generated
- [ ] Test SSO gateway redirect
- [ ] Cancel subscription
- [ ] Verify entitlements revoked
- [ ] Test grace period (payment failure)
- [ ] Test license renewal cron
- [ ] Verify idempotency (run provision twice)

---

## Definition of Done

- ✅ Provisioning engine deployed
- ✅ All 4 tiers implemented
- ✅ Wired into webhook
- ✅ Cron jobs scheduled
- ✅ Seed data loaded
- ✅ End-to-end test passed

---

## Next Phase

**[Phase 4: Tier Enforcement](./PHASE-4-TIER-ENFORCEMENT.md)**
