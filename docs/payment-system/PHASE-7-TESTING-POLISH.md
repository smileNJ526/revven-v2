# Phase 7: Testing & Polish

**Status:** 🔴 Not Started
**Priority:** P3 - Normal
**Duration:** 5 days
**Team:** QA Engineer + Developers
**Prerequisites:** Phases 0-6 complete

---

## Overview

Comprehensive testing to ensure the system works reliably before launch.

---

## Automated Testing

### Task 7.1: Write unit tests for entitlement functions
**Effort:** 6 hours | **Priority:** P2 | **Assignee:** Backend Dev

**Files:** `/supabase/functions/_tests/*.test.ts`

**Test Coverage:**
- [ ] Provisioning logic (all 4 tiers)
- [ ] Deprovisioning logic
- [ ] Renewal logic
- [ ] Access validation functions
- [ ] Quota checking
- [ ] Grace period handling

**Example Test:**
```typescript
import { assertEquals } from 'https://deno.land/std/testing/asserts.ts';

Deno.test('provisionSSO creates entitlement with JWT', async () => {
  const userId = 'test-user-id';
  const template = {
    tool_name: 'Revan AI',
    enforcement_tier: 'tier_3_sso',
    subscription_tier: 'pro',
  };

  const result = await provisionSSO(userId, template);

  assertEquals(result.status, 'active');
  assertEquals(result.metadata.jwt !== undefined, true);
});
```

**Target:** 80%+ code coverage

---

### Task 7.2: Write integration tests for webhooks
**Effort:** 6 hours | **Priority:** P1 | **Assignee:** Backend Dev

**Test Scenarios:**
```typescript
describe('Stripe Webhook Integration', () => {
  test('checkout.session.completed creates subscription', async () => {
    const event = createMockStripeEvent('checkout.session.completed', {
      customer_email: 'test@example.com',
      metadata: { user_id: 'test-user' },
    });

    const response = await processWebhook(event);

    expect(response.status).toBe(200);

    const subscription = await getSubscription('test-user');
    expect(subscription.status).toBe('active');
    expect(subscription.subscription_tier).toBe('pro');
  });

  test('customer.subscription.deleted revokes entitlements', async () => {
    // ... test logic
  });

  test('invoice.payment_failed sets grace period', async () => {
    // ... test logic
  });

  test('duplicate events are idempotent', async () => {
    const event = createMockStripeEvent('checkout.session.completed');

    await processWebhook(event);
    await processWebhook(event); // Send same event twice

    const subscriptions = await getSubscriptionsForUser('test-user');
    expect(subscriptions.length).toBe(1); // Only one subscription
  });
});
```

---

### Task 7.3: Write frontend tests for access control
**Effort:** 5 hours | **Priority:** P2 | **Assignee:** Frontend Dev

**Files:** `/src/__tests__/*.test.tsx`

**Test Coverage:**
- [ ] `<FeatureGate>` component
- [ ] `useToolAccess` hook
- [ ] Upgrade prompts display
- [ ] Navigation hides gated items

**Example Test:**
```tsx
import { render, screen } from '@testing-library/react';
import { FeatureGate } from '@/components/subscription/FeatureGate';

describe('FeatureGate', () => {
  it('shows content when user has access', async () => {
    mockToolAccess({ has_access: true });

    render(
      <FeatureGate toolName="VSL Generator">
        <div>VSL Content</div>
      </FeatureGate>
    );

    expect(await screen.findByText('VSL Content')).toBeInTheDocument();
  });

  it('shows upgrade prompt when no access', async () => {
    mockToolAccess({ has_access: false, reason: 'no_active_subscription' });

    render(
      <FeatureGate toolName="VSL Generator">
        <div>VSL Content</div>
      </FeatureGate>
    );

    expect(await screen.findByText(/upgrade to pro/i)).toBeInTheDocument();
  });
});
```

---

### Task 7.4: Create E2E test suite
**Effort:** 8 hours | **Priority:** P2 | **Assignee:** QA

**Tool:** Playwright or Cypress

**Test Flows:**
1. **Full subscription flow:**
   - Sign up → Browse pricing → Click subscribe → Complete checkout → Access pro tool

2. **Subscription management:**
   - Login as pro user → Visit Member Portal → View entitlements → Cancel subscription

3. **Payment failure & grace:**
   - Trigger payment failure → Verify grace period → Reactivate

4. **Admin operations:**
   - Login as admin → View subscriptions → Troubleshoot entitlement → Manual provision

**Example E2E Test:**
```javascript
test('user can subscribe and access pro tools', async ({ page }) => {
  // Sign up
  await page.goto('/signup');
  await page.fill('[name="email"]', 'test@example.com');
  await page.fill('[name="password"]', 'password123');
  await page.click('button[type="submit"]');

  // Go to pricing
  await page.goto('/pricing');
  await page.click('text=Subscribe to PRO');

  // Complete Stripe checkout (mocked or test mode)
  await page.fill('[name="cardNumber"]', '4242424242424242');
  await page.fill('[name="cardExpiry"]', '12/34');
  await page.fill('[name="cardCvc"]', '123');
  await page.click('text=Subscribe');

  // Verify redirected to success page
  await page.waitForURL('/subscription/success');
  expect(await page.textContent('h1')).toContain('Welcome');

  // Access pro tool
  await page.goto('/tools/vsl-generator');
  expect(await page.isVisible('text=VSL Generator')).toBe(true);
  expect(await page.isVisible('text=Upgrade')).toBe(false);
});
```

---

## Manual QA

### Task 7.5: Execute QA checklist
**Effort:** 8 hours | **Priority:** P1 | **Assignee:** QA

**Comprehensive Test Cases:**

#### Pricing & Checkout
- [ ] Pricing page displays correctly
- [ ] All tiers shown with features
- [ ] Monthly/annual toggle works
- [ ] "Subscribe" button redirects to Stripe
- [ ] Checkout session creates correctly
- [ ] Payment succeeds → redirect to success page
- [ ] Payment canceled → redirect to cancel page

#### Subscription Management
- [ ] Webhook processes subscription creation
- [ ] `user_subscriptions` record created
- [ ] `user_roles` updated correctly
- [ ] Entitlements provisioned for all tools
- [ ] User sees PRO badge/indicator

#### Member Portal
- [ ] Portal accessible from navigation
- [ ] Subscription summary displays correctly
- [ ] Entitlements list shows all tools
- [ ] Tier 3 tools: "Open App" button works
- [ ] SSO gateway redirects correctly with JWT
- [ ] Tier 1 tools: "Get Code" reveals license
- [ ] License code copyable
- [ ] Usage stats display correctly
- [ ] "Manage Billing" opens Stripe portal
- [ ] Cancel subscription button works
- [ ] Billing history shows invoices

#### Access Control
- [ ] Free users cannot see pro tools in nav
- [ ] Free users see upgrade prompt on pro features
- [ ] Free users blocked at API level (403/401)
- [ ] PRO users can access all pro tools
- [ ] Elite users can access elite+ tools
- [ ] Admin can access everything

#### Cancellation & Grace Period
- [ ] User can cancel subscription
- [ ] Subscription marked `cancel_at_period_end`
- [ ] Access continues until period end
- [ ] After period end, access revoked
- [ ] Payment failure triggers grace period
- [ ] Grace period lasts 7 days
- [ ] Payment success during grace reactivates
- [ ] After grace period, access revoked

#### Admin Tools
- [ ] Admin can view all subscriptions
- [ ] Search/filter works
- [ ] Subscription detail page loads
- [ ] Entitlement troubleshooting shows errors
- [ ] "Retry" button re-provisions
- [ ] Analytics dashboard displays metrics
- [ ] Manual subscription creation works
- [ ] Refund processing works

#### Edge Cases
- [ ] Duplicate checkout attempts blocked
- [ ] Expired JWT rejected at SSO gateway
- [ ] Invalid license codes rejected
- [ ] Quota exceeded returns 429
- [ ] Stripe webhook signature failures logged
- [ ] Missing user IDs handled gracefully

---

### Task 7.6: User Acceptance Testing (UAT)
**Effort:** 16 hours (2 days) | **Priority:** P1 | **Assignee:** Product + QA

**Process:**
1. Recruit 10-20 beta users
2. Provide test instructions and test accounts
3. Users complete full flow:
   - Sign up
   - Subscribe to PRO
   - Access tools
   - Use Member Portal
   - Provide feedback
4. Collect feedback via survey
5. Log bugs and issues
6. Fix critical bugs before launch

**Feedback Survey:**
- How easy was the checkout process? (1-5)
- Were the tool access instructions clear? (1-5)
- Did you encounter any errors?
- What could be improved?
- Would you recommend to others?

---

## Performance Testing

### Task 7.7: Load testing
**Effort:** 4 hours | **Priority:** P3 | **Assignee:** DevOps

**Scenarios:**
- 100 concurrent checkouts
- 1000 webhook events in 1 minute
- 500 concurrent SSO gateway requests

**Tools:** Artillery, k6, or Apache JMeter

**Acceptance Criteria:**
- [ ] Checkout completes in < 3 seconds (p95)
- [ ] Webhook processing < 500ms (p95)
- [ ] SSO gateway < 200ms (p95)
- [ ] No database deadlocks
- [ ] No edge function timeouts

---

## Definition of Done

- ✅ 80%+ code coverage on backend
- ✅ All integration tests passing
- ✅ E2E test suite passing
- ✅ QA checklist 100% complete
- ✅ UAT feedback collected
- ✅ Critical bugs fixed
- ✅ Performance targets met
- ✅ Load testing passed

---

## Next Phase

**[Phase 8: Analytics & Monitoring](./PHASE-8-ANALYTICS-MONITORING.md)**
