# Payment System Architecture Overview

**Visual guide to the subscription system architecture**

---

## System Flow Diagram

```
┌─────────────┐
│    USER     │
└──────┬──────┘
       │
       │ 1. Browse Pricing
       ▼
┌─────────────────────────┐
│   Pricing Page          │
│   - Basic (Free)        │
│   - PRO ($29/mo)        │
│   - Elite ($79/mo)      │
│   - Beast ($199/mo)     │
└──────┬──────────────────┘
       │
       │ 2. Click "Subscribe"
       ▼
┌─────────────────────────┐
│  Checkout Session API   │
│  (Supabase Function)    │
│  - Verify user          │
│  - Check existing sub   │
│  - Create Stripe session│
└──────┬──────────────────┘
       │
       │ 3. Redirect to Stripe
       ▼
┌─────────────────────────┐
│   Stripe Checkout       │
│   - Enter card info     │
│   - Complete payment    │
└──────┬──────────────────┘
       │
       │ 4. Webhook event
       ▼
┌─────────────────────────────────────┐
│     Stripe Webhook Handler          │
│  - checkout.session.completed       │
│  - customer.subscription.updated    │
│  - invoice.payment_succeeded        │
│  - invoice.payment_failed           │
└──────┬──────────────────────────────┘
       │
       │ 5. Create subscription record
       ▼
┌─────────────────────────┐
│  user_subscriptions     │
│  Database Table         │
│  - user_id              │
│  - tier (pro/elite/...)│
│  - status (active)      │
│  - stripe_sub_id        │
└──────┬──────────────────┘
       │
       │ 6. Trigger provisioning
       ▼
┌─────────────────────────────────────┐
│    Entitlements Broker              │
│  - Read benefit_templates           │
│  - Provision access by tier         │
│    • Tier 3: SSO/JWT                │
│    • Tier 2: Partner API            │
│    • Tier 1: License code           │
│    • Tier 0: Discount               │
└──────┬──────────────────────────────┘
       │
       │ 7. Create entitlements
       ▼
┌─────────────────────────┐
│     entitlements        │
│     Database Table      │
│  - user_id              │
│  - tool_name            │
│  - status (active)      │
│  - valid_until          │
└──────┬──────────────────┘
       │
       │ 8. User accesses tool
       ▼
┌─────────────────────────┐
│   Member Portal         │
│  - View entitlements    │
│  - Get license codes    │
│  - Manage subscription  │
└──────┬──────────────────┘
       │
       │ 9. Open tool
       ▼
┌─────────────────────────┐
│  SSO Gateway / Tool     │
│  - Validate JWT         │
│  - Grant access         │
└─────────────────────────┘
```

---

## Database Schema

```
┌──────────────────────┐
│   auth.users         │
│   (Supabase Auth)    │
└──────────┬───────────┘
           │
           ├──────────────────────────────────┐
           │                                  │
┌──────────▼──────────┐         ┌────────────▼─────────────┐
│   profiles          │         │   user_subscriptions     │
│  - id (PK)          │         │  - id (PK)               │
│  - email            │         │  - user_id (FK)          │
│  - display_name     │         │  - subscription_tier     │
│  - avatar_url       │         │    (basic/pro/elite/...)│
└──────────┬──────────┘         │  - status                │
           │                     │    (active/canceled/...) │
           │                     │  - stripe_customer_id    │
           │                     │  - stripe_subscription_id│
           │                     │  - current_period_end    │
           │                     └────────────┬─────────────┘
           │                                  │
           │                     ┌────────────▼─────────────┐
           │                     │   entitlements           │
           │                     │  - id (PK)               │
           │                     │  - user_id (FK)          │
           │                     │  - subscription_id (FK)  │
           │                     │  - tool_name             │
           │                     │  - enforcement_tier      │
           │                     │  - status (active/...)   │
           │                     │  - valid_until           │
           │                     │  - partner_ref           │
           │                     └──────────────────────────┘
           │
┌──────────▼──────────┐
│   user_roles        │         ┌──────────────────────────┐
│  - user_id (FK)     │         │   benefit_templates      │
│  - role             │         │  - id (PK)               │
│    (admin/user/     │         │  - tool_name             │
│     elite_member/   │         │  - subscription_tier     │
│     beast)          │         │  - enforcement_tier      │
└─────────────────────┘         │    (tier_3_sso/...)      │
                                │  - partner_config        │
                                └──────────────────────────┘

┌──────────────────────┐        ┌──────────────────────────┐
│   payment_history    │        │   license_issue_log      │
│  - stripe_invoice_id │        │  - license_code          │
│  - user_id (FK)      │        │  - user_id (FK)          │
│  - amount_paid       │        │  - tool_name             │
│  - invoice_pdf       │        │  - valid_until           │
└──────────────────────┘        └──────────────────────────┘
```

---

## 4-Tier Enforcement Model

### Tier 3: SSO/Gateway (Strongest Control)
```
User clicks "Open App"
         │
         ▼
  SSO Gateway Endpoint
         │
         ├─── Verify active entitlement
         ├─── Generate short-lived JWT
         ▼
  Redirect to tool with JWT
         │
         ▼
  Tool validates JWT → Grant access

✅ Immediate revocation on cancel
✅ We control the access completely
✅ Best for: Internal tools (Revan, VSL Generator)
```

### Tier 2: API Seat Control
```
Subscription created
         │
         ▼
  Call Partner API
  POST /users
  { email, plan }
         │
         ▼
  Partner creates account
  Returns user_id
         │
         ▼
  Store partner_ref in entitlements

On Cancel:
  DELETE /users/{partner_ref}

✅ Near-immediate revocation
✅ Partner manages the user
✅ Best for: Tools with APIs (CloseBot, partner tools)
```

### Tier 1: Renewable License (Monthly Code)
```
Subscription created
         │
         ▼
  Generate unique license code
  Valid until: subscription.period_end
         │
         ▼
  User copies code from Member Portal
         │
         ▼
  User redeems code in partner tool

On Cancel:
  Don't issue next month's code
  Current code expires naturally

✅ No immediate revocation (gradual)
✅ No partner integration needed
✅ Best for: Tools without APIs
```

### Tier 0: Perk/Discount (No Access Guarantee)
```
Subscription created
         │
         ▼
  Store discount code in entitlements
  metadata: { code: "AI4B_MEMBER_10" }
         │
         ▼
  User sees "Member Perk" in portal
         │
         ▼
  User applies discount at partner site

On Cancel:
  Perk just disappears from portal
  No revocation needed

✅ Zero integration required
✅ No access promise
✅ Best for: Discounts, trials, one-time offers
```

---

## Access Control Flow

```
User attempts to access PRO feature
         │
         ▼
┌────────────────────────────────┐
│  Frontend: useToolAccess()     │
│  - Calls check_tool_access RPC │
└────────────┬───────────────────┘
             │
             ▼
┌────────────────────────────────┐
│  Database: check_tool_access   │
│  1. Check active subscription  │
│  2. Check entitlement exists   │
│  3. Check not expired          │
└────────────┬───────────────────┘
             │
        ┌────┴────┐
        │         │
    Has access   No access
        │         │
        ▼         ▼
  Render      Show upgrade
  feature     prompt
```

---

## Cancellation & Grace Period Flow

```
Payment fails
      │
      ▼
┌───────────────────────┐
│ Webhook:              │
│ invoice.payment_failed│
└───────┬───────────────┘
        │
        ▼
Set status = "past_due"
Set entitlements = "paused"
        │
        ▼
    7-day grace period
        │
    ┌───┴───┐
    │       │
Payment    Payment
succeeds   still failed
    │       │
    ▼       ▼
Reactivate  Deprovision
everything  entitlements
```

---

## Component Architecture

### Backend (Supabase Edge Functions)
```
/supabase/functions/
│
├── stripe-webhook/         (Handles Stripe events)
├── create-checkout-session/ (Initiate subscription)
├── provision-entitlements/ (Grant tool access)
├── renew-entitlements/     (Monthly cron job)
├── sso-gateway/            (Tier 3 SSO redirect)
├── get-subscription-status/(Query subscription info)
└── cancel-subscription/    (Handle cancellations)
```

### Frontend (React Components)
```
/src/
│
├── pages/
│   ├── Pricing.tsx           (Pricing page)
│   ├── MemberPortal.tsx      (User dashboard)
│   ├── subscription/
│   │   ├── Success.tsx       (Post-checkout success)
│   │   └── Canceled.tsx      (Checkout canceled)
│   └── admin/
│       ├── Subscriptions.tsx (Admin: view all subs)
│       └── SubscriptionDetail.tsx
│
├── components/subscription/
│   ├── CheckoutButton.tsx    (Stripe checkout trigger)
│   ├── FeatureGate.tsx       (Access control wrapper)
│   ├── UpgradePrompt.tsx     (Shown when no access)
│   ├── EntitlementCard.tsx   (Display tool access)
│   ├── LicenseCodeModal.tsx  (Show Tier 1 codes)
│   └── SubscriptionSummary.tsx
│
└── hooks/
    ├── useToolAccess.ts      (Check access to tool)
    └── useSubscription.ts    (Get subscription info)
```

---

## Monitoring & Alerts

```
┌─────────────────────────┐
│   Stripe Dashboard      │
│  - Webhook delivery     │
│  - Payment success rate │
└─────────────────────────┘

┌─────────────────────────┐
│   Supabase Logs         │
│  - Edge function errors │
│  - Database queries     │
└─────────────────────────┘

┌─────────────────────────┐
│   Custom Dashboard      │
│  - MRR / ARR            │
│  - Active subscriptions │
│  - Churn rate           │
│  - Provisioning errors  │
└─────────────────────────┘

┌─────────────────────────┐
│   Alerts (Slack/Email)  │
│  - Webhook failures     │
│  - High-value cancel    │
│  - Payment failures     │
│  - Provisioning errors  │
└─────────────────────────┘
```

---

## Security Layers

### 1. Authentication (Supabase Auth)
- JWT-based authentication
- Session management
- Email/password + OAuth

### 2. Authorization (Row Level Security)
- Database-level access control
- Users can only see own data
- Admins bypass restrictions

### 3. API Security
- Stripe webhook signature verification
- Edge function authentication required
- CORS policies

### 4. Payment Security
- PCI compliance via Stripe
- No card data stored locally
- Stripe Radar for fraud detection

### 5. Entitlement Security
- JWT signatures for Tier 3 tools
- Short-lived tokens (15 min)
- Partner API keys encrypted

---

## Scalability Considerations

### Database
- Indexed foreign keys
- Partitioning for large tables (subscription_events)
- RLS policies optimized

### Edge Functions
- Stateless design
- Auto-scaling by Supabase
- Webhook retry logic

### Caching
- React Query for frontend caching (5 min)
- Entitlement checks cached
- Subscription status cached

### Performance Targets
- Webhook processing: < 500ms (p95)
- Checkout completion: < 3 seconds (p95)
- SSO gateway redirect: < 200ms (p95)
- API quota check: < 50ms (p95)

---

## Data Flow Example: New Subscription

```
TIME    EVENT                           SYSTEM ACTION
═══════════════════════════════════════════════════════════
00:00   User clicks "Subscribe"        → Create checkout session
00:01   Redirect to Stripe             → User enters card info
00:30   User completes payment         → Stripe processes
00:31   Stripe sends webhook           → Webhook handler receives
00:31   Webhook validated              → Verify signature
00:31   Create subscription record     → INSERT user_subscriptions
00:31   Update user roles              → Call sync_subscription_to_role()
00:31   Reset token allocation         → Call reset_monthly_token_allocation()
00:32   Trigger provisioning           → Call provision-entitlements function
00:32   Read benefit templates         → SELECT FROM benefit_templates
00:32   Provision Tier 3 tools         → Generate JWT, store in entitlements
00:33   Provision Tier 2 tools         → Call partner APIs
00:34   Provision Tier 1 tools         → Generate license codes
00:35   Log subscription event         → INSERT subscription_events
00:35   Send welcome email             → Queue email
00:36   Redirect to success page       → User sees "Welcome to PRO!"
```

**Total Time:** ~36 seconds from payment to full access

---

This architecture supports:
- ✅ Automatic provisioning/deprovisioning
- ✅ Multiple enforcement tiers
- ✅ Scalable to thousands of users
- ✅ Self-service subscription management
- ✅ Comprehensive monitoring
- ✅ Secure by default
