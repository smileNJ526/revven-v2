# Phase 5: Member Portal (UX)

**Status:** 🔴 Not Started
**Priority:** P2 - Medium
**Duration:** 7 days
**Team:** 1 Frontend Developer
**Prerequisites:** Phases 0-4 complete

---

## Overview

Build the user-facing dashboard where members manage their subscription and access tools.

---

## Tasks

### Task 5.1: Create Member Portal page
**Effort:** 8 hours | **Priority:** P1

**File:** `/src/pages/MemberPortal.tsx`

**Sections:**
1. Subscription overview
2. Your toolkit (entitlements)
3. Usage stats
4. Billing management

```tsx
export function MemberPortal() {
  return (
    <div className="container mx-auto p-6">
      <h1>Member Portal</h1>

      <SubscriptionSummary />
      <UsageStats />
      <EntitlementsGrid />
      <BillingSection />
    </div>
  );
}
```

---

### Task 5.2: Create `<EntitlementCard>` component
**Effort:** 6 hours | **Priority:** P1

**File:** `/src/components/subscription/EntitlementCard.tsx`

**Card variants by tier:**

**Tier 3 (SSO):**
```tsx
<Card>
  <CardHeader>
    <CardTitle>Revan AI</CardTitle>
    <Badge>Active</Badge>
  </CardHeader>
  <CardContent>
    <p>AI-powered content assistant</p>
  </CardContent>
  <CardFooter>
    <Button onClick={() => window.location.href = '/sso-gateway?tool=revan-ai'}>
      Open App
    </Button>
  </CardFooter>
</Card>
```

**Tier 1 (Renewable):**
```tsx
<Card>
  <CardHeader>
    <CardTitle>CloseBot</CardTitle>
    <Badge>Active until Dec 31</Badge>
  </CardHeader>
  <CardContent>
    <p>Sales automation tool</p>
    <p className="text-sm text-muted-foreground">
      Renews monthly with subscription
    </p>
  </CardContent>
  <CardFooter>
    <Button onClick={handleRevealCode}>Get Access Code</Button>
  </CardFooter>
</Card>
```

---

### Task 5.3: Create license code reveal modal
**Effort:** 4 hours | **Priority:** P1

**File:** `/src/components/subscription/LicenseCodeModal.tsx`

```tsx
export function LicenseCodeModal({ toolName, onClose }) {
  const { data: license } = useQuery({
    queryKey: ['license', toolName],
    queryFn: async () => {
      const { data } = await supabase
        .from('license_issue_log')
        .select('license_code, valid_until')
        .eq('tool_name', toolName)
        .order('issued_at', { ascending: false })
        .limit(1)
        .single();
      return data;
    },
  });

  return (
    <Dialog>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{toolName} Access Code</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="bg-muted p-4 rounded font-mono text-lg text-center">
            {license?.license_code}
          </div>
          <Button onClick={handleCopy}>Copy Code</Button>
          <p className="text-sm text-muted-foreground">
            Valid until {formatDate(license?.valid_until)}
          </p>
          <Alert>
            <Info className="h-4 w-4" />
            <AlertDescription>
              A new code will be issued automatically when this one expires,
              as long as your subscription is active.
            </AlertDescription>
          </Alert>
        </div>
      </DialogContent>
    </Dialog>
  );
}
```

---

### Task 5.4: Create usage stats component
**Effort:** 5 hours | **Priority:** P2

**File:** `/src/components/subscription/UsageStats.tsx`

```tsx
export function UsageStats() {
  const { data: usage } = useQuery({
    queryKey: ['usage'],
    queryFn: async () => {
      const { data } = await supabase
        .from('user_subscriptions')
        .select('current_month_tokens, monthly_token_limit')
        .eq('status', 'active')
        .single();
      return data;
    },
  });

  const percentage = (usage?.current_month_tokens / usage?.monthly_token_limit) * 100;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Usage This Month</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div>
            <div className="flex justify-between mb-2">
              <span>Tokens</span>
              <span>{usage?.current_month_tokens.toLocaleString()} / {usage?.monthly_token_limit?.toLocaleString() || '∞'}</span>
            </div>
            <Progress value={percentage} />
          </div>
          {percentage > 80 && (
            <Alert variant="warning">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                You're approaching your monthly limit. Upgrade for more tokens.
              </AlertDescription>
            </Alert>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
```

---

### Task 5.5: Create subscription summary card
**Effort:** 4 hours | **Priority:** P1

**File:** `/src/components/subscription/SubscriptionSummary.tsx`

```tsx
export function SubscriptionSummary() {
  const { data: sub } = useQuery({
    queryKey: ['subscription'],
    queryFn: async () => {
      const { data } = await supabase
        .from('user_subscriptions')
        .select('*')
        .eq('status', 'active')
        .single();
      return data;
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Your Subscription
          <Badge>{sub?.subscription_tier.toUpperCase()}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="space-y-2">
          <div className="flex justify-between">
            <dt>Status</dt>
            <dd><Badge variant={sub?.status === 'active' ? 'success' : 'destructive'}>{sub?.status}</Badge></dd>
          </div>
          <div className="flex justify-between">
            <dt>Renews</dt>
            <dd>{formatDate(sub?.current_period_end)}</dd>
          </div>
          {sub?.cancel_at_period_end && (
            <Alert variant="warning">
              <AlertDescription>
                Your subscription will cancel on {formatDate(sub?.current_period_end)}
              </AlertDescription>
            </Alert>
          )}
        </dl>
      </CardContent>
      <CardFooter className="flex gap-2">
        <Button variant="outline" onClick={handleManageBilling}>
          Manage Billing
        </Button>
        {!sub?.cancel_at_period_end && (
          <Button variant="ghost" onClick={handleCancel}>
            Cancel Subscription
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
```

---

### Task 5.6: Create billing history table
**Effort:** 4 hours | **Priority:** P2

**File:** `/src/components/subscription/BillingHistory.tsx`

```tsx
export function BillingHistory() {
  const { data: payments } = useQuery({
    queryKey: ['payments'],
    queryFn: async () => {
      const { data } = await supabase
        .from('payment_history')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(10);
      return data;
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Billing History</CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Invoice</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {payments?.map((payment) => (
              <TableRow key={payment.id}>
                <TableCell>{formatDate(payment.paid_at)}</TableCell>
                <TableCell>${(payment.amount_paid / 100).toFixed(2)}</TableCell>
                <TableCell><Badge>{payment.status}</Badge></TableCell>
                <TableCell>
                  <Button variant="ghost" size="sm" asChild>
                    <a href={payment.invoice_pdf} target="_blank">
                      Download PDF
                    </a>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
```

---

### Task 5.7: Implement SSO gateway
**Effort:** 8 hours | **Priority:** P0

**Backend:** `/supabase/functions/sso-gateway/index.ts`

```typescript
Deno.serve(async (req) => {
  const url = new URL(req.url);
  const toolName = url.searchParams.get('tool');

  const { data: { user } } = await supabaseClient.auth.getUser();
  if (!user) return new Response('Unauthorized', { status: 401 });

  const { data: entitlement } = await supabase
    .from('entitlements')
    .select('metadata')
    .eq('user_id', user.id)
    .eq('tool_name', toolName)
    .eq('status', 'active')
    .single();

  if (!entitlement) {
    return Response.redirect(`${APP_URL}/member-portal?error=no_access`);
  }

  const jwt = entitlement.metadata.jwt;
  const toolUrl = getToolURL(toolName);

  return Response.redirect(`${toolUrl}?token=${jwt}`);
});
```

---

### Task 5.8: Add portal link to navigation
**Effort:** 1 hour | **Priority:** P1

Update [AppSidebar.tsx](../../src/layouts/AppSidebar.tsx):

```tsx
{
  path: '/member-portal',
  label: 'Member Portal',
  icon: CreditCard,
  requiresAuth: true,
}
```

---

### Task 5.9: Create onboarding flow
**Effort:** 6 hours | **Priority:** P2

**File:** `/src/components/subscription/OnboardingFlow.tsx`

Shows after first subscription:
- Welcome message
- List of available tools
- How to access each tool
- Dismissible checklist

---

## Testing Checklist

- [ ] Member Portal accessible from nav
- [ ] Subscription summary shows correct data
- [ ] Entitlement cards display correctly
- [ ] Tier 3 tools: "Open App" redirects via SSO
- [ ] Tier 1 tools: "Get Code" reveals license
- [ ] Usage stats display correctly
- [ ] Billing history shows invoices
- [ ] "Manage Billing" opens Stripe portal
- [ ] Cancel subscription works

---

## Definition of Done

- ✅ Member Portal page live
- ✅ All components implemented
- ✅ SSO gateway functional
- ✅ Navigation updated
- ✅ End-to-end user flow tested

---

## Next Phase

**[Phase 6: Admin Dashboard](./PHASE-6-ADMIN-DASHBOARD.md)**
