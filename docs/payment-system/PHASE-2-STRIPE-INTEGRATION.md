# Phase 2: Stripe Integration

**Status:** 🔴 Not Started
**Priority:** P0 - Critical
**Duration:** 7 days
**Team:** 1 Backend Dev + 1 Frontend Dev
**Prerequisites:** Phase 0, Phase 1 complete

---

## Overview

Build the complete Stripe payment flow: checkout, subscription management, and billing portal.

### Goals
- Create checkout session endpoint
- Build pricing page with Stripe integration
- Implement success/cancel pages
- Integrate Stripe Customer Portal
- Update webhook to log payments

---

## Backend Tasks

### Task 2.1: Create checkout session Edge Function
**Effort:** 4 hours | **Priority:** P0 | **Assignee:** Backend Dev

**File:** `/supabase/functions/create-checkout-session/index.ts`

**Implementation:**
```typescript
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!);

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  const supabaseClient = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: req.headers.get('Authorization')! } } }
  );

  // Get authenticated user
  const { data: { user }, error: authError } = await supabaseClient.auth.getUser();
  if (authError || !user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
  }

  const { price_id, success_url, cancel_url } = await req.json();

  // Check for existing active subscription
  const { data: existingSub } = await supabaseClient
    .from('user_subscriptions')
    .select('id, status')
    .eq('user_id', user.id)
    .eq('status', 'active')
    .single();

  if (existingSub) {
    return new Response(
      JSON.stringify({ error: 'You already have an active subscription' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  try {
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
  } catch (error) {
    console.error('Stripe checkout error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
});
```

**Acceptance Criteria:**
- [ ] Function deployed to Supabase
- [ ] Requires authentication
- [ ] Prevents duplicate subscriptions
- [ ] Creates Stripe checkout session
- [ ] Returns session URL
- [ ] Handles errors gracefully

---

### Task 2.2: Create portal session function
**Effort:** 2 hours | **Priority:** P2 | **Assignee:** Backend Dev

**File:** `/supabase/functions/create-portal-session/index.ts`

**Implementation:**
```typescript
const session = await stripe.billingPortal.sessions.create({
  customer: stripeCustomerId,
  return_url: `${Deno.env.get('APP_URL')}/member-portal`,
});

return new Response(JSON.stringify({ url: session.url }));
```

---

### Task 2.3: Create get-subscription-status function
**Effort:** 3 hours | **Priority:** P1 | **Assignee:** Backend Dev

Returns user's subscription details.

**Response Format:**
```json
{
  "subscription": {
    "tier": "pro",
    "status": "active",
    "current_period_end": "2025-12-05T00:00:00Z"
  },
  "entitlements": [...],
  "recent_payments": [...]
}
```

---

### Task 2.4: Create cancel-subscription function
**Effort:** 3 hours | **Priority:** P1 | **Assignee:** Backend Dev

Allows users to cancel at period end.

```typescript
const subscription = await stripe.subscriptions.update(subscriptionId, {
  cancel_at_period_end: true,
});

await supabase
  .from('user_subscriptions')
  .update({ cancel_at_period_end: true })
  .eq('stripe_subscription_id', subscriptionId);
```

---

### Task 2.5: Update webhook to log payments
**Effort:** 3 hours | **Priority:** P1 | **Assignee:** Backend Dev

Update existing webhook to write to `payment_history` table.

**On `invoice.paid`:**
```typescript
await supabase.from('payment_history').insert({
  user_id: userId,
  stripe_invoice_id: invoice.id,
  amount_paid: invoice.amount_paid,
  status: invoice.status,
  invoice_pdf: invoice.invoice_pdf,
  hosted_invoice_url: invoice.hosted_invoice_url,
  paid_at: new Date(invoice.status_transitions.paid_at * 1000),
});
```

---

## Frontend Tasks

### Task 2.6: Create CheckoutButton component
**Effort:** 4 hours | **Priority:** P0 | **Assignee:** Frontend Dev

**File:** `/src/components/subscription/CheckoutButton.tsx`

```tsx
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useState } from 'react';

interface CheckoutButtonProps {
  priceId: string;
  children: React.ReactNode;
}

export function CheckoutButton({ priceId, children }: CheckoutButtonProps) {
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

      // Redirect to Stripe Checkout
      window.location.href = data.url;
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to start checkout',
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

### Task 2.7: Create Pricing page
**Effort:** 8 hours | **Priority:** P1 | **Assignee:** Frontend Dev

**File:** `/src/pages/Pricing.tsx`

**Features:**
- Responsive design (mobile-first)
- 3-4 pricing tiers displayed
- Monthly/Annual toggle
- Feature comparison table
- CheckoutButton integration
- Shows "Current Plan" for logged-in users

**Tier Structure:**
```typescript
const tiers = [
  {
    name: 'Basic',
    price: 0,
    priceId: null,
    features: [
      'Community access',
      'Basic templates',
      '10 prompts/month',
    ],
  },
  {
    name: 'PRO',
    price: 29,
    priceId: 'price_xxx',
    features: [
      'Everything in Basic',
      'Unlimited prompts',
      'PRO Toolkit access',
      'Renewable tool licenses',
    ],
  },
  // ... more tiers
];
```

---

### Task 2.8: Create Success page
**Effort:** 3 hours | **Priority:** P1 | **Assignee:** Frontend Dev

**File:** `/src/pages/subscription/Success.tsx`

**Content:**
- Success icon/animation
- "Welcome to PRO!" message
- Next steps (check email, visit Member Portal)
- CTA button to Member Portal

---

### Task 2.9: Create Canceled page
**Effort:** 2 hours | **Priority:** P2 | **Assignee:** Frontend Dev

**File:** `/src/pages/subscription/Canceled.tsx`

**Content:**
- Friendly message
- "Try again" button → back to pricing
- Optional feedback form

---

## Testing Checklist

- [ ] Backend: Checkout session creates successfully
- [ ] Backend: Prevents duplicate subscriptions
- [ ] Frontend: Pricing page renders correctly
- [ ] Frontend: Checkout button redirects to Stripe
- [ ] Integration: Complete checkout flow end-to-end
- [ ] Webhook: Payment recorded in `payment_history`
- [ ] User redirected to success page after payment
- [ ] Subscription visible in database

---

## Definition of Done

- ✅ All functions deployed
- ✅ Pricing page live
- ✅ End-to-end checkout tested
- ✅ Payments logged to database
- ✅ Success/cancel pages working

---

## Next Phase

**[Phase 3: Entitlements Broker](./PHASE-3-ENTITLEMENTS-BROKER.md)**
