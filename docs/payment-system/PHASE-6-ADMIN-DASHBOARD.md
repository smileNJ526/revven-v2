# Phase 6: Admin Dashboard (Operations)

**Status:** 🔴 Not Started
**Priority:** P2 - Medium
**Duration:** 5 days
**Team:** 1 Frontend Developer
**Prerequisites:** Phases 0-5 complete

---

## Overview

Build admin tools to manage subscriptions, troubleshoot entitlements, and monitor the system.

---

## Tasks

### Task 6.1: Create admin subscriptions list page
**Effort:** 6 hours | **Priority:** P1

**File:** `/src/pages/admin/Subscriptions.tsx`

**Features:**
- Table of all subscriptions
- Search by email/user ID
- Filter by status (active, canceled, past_due)
- Filter by tier
- Export to CSV
- Pagination

```tsx
export function AdminSubscriptions() {
  const [filters, setFilters] = useState({
    status: 'all',
    tier: 'all',
    search: '',
  });

  const { data: subscriptions } = useQuery({
    queryKey: ['admin-subscriptions', filters],
    queryFn: async () => {
      let query = supabase
        .from('user_subscriptions')
        .select('*, profiles(email, display_name)');

      if (filters.status !== 'all') {
        query = query.eq('status', filters.status);
      }

      if (filters.tier !== 'all') {
        query = query.eq('subscription_tier', filters.tier);
      }

      if (filters.search) {
        query = query.ilike('profiles.email', `%${filters.search}%`);
      }

      const { data } = await query.order('created_at', { ascending: false });
      return data;
    },
  });

  return (
    <div className="container p-6">
      <h1>Subscriptions</h1>

      <div className="flex gap-4 mb-6">
        <Input
          placeholder="Search by email..."
          value={filters.search}
          onChange={(e) => setFilters({ ...filters, search: e.target.value })}
        />
        <Select value={filters.status} onValueChange={(v) => setFilters({ ...filters, status: v })}>
          <SelectItem value="all">All Statuses</SelectItem>
          <SelectItem value="active">Active</SelectItem>
          <SelectItem value="canceled">Canceled</SelectItem>
          <SelectItem value="past_due">Past Due</SelectItem>
        </Select>
        <Button onClick={handleExport}>Export CSV</Button>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>User</TableHead>
            <TableHead>Tier</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Start Date</TableHead>
            <TableHead>Renewal</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {subscriptions?.map((sub) => (
            <TableRow key={sub.id}>
              <TableCell>{sub.profiles.email}</TableCell>
              <TableCell><Badge>{sub.subscription_tier}</Badge></TableCell>
              <TableCell><Badge>{sub.status}</Badge></TableCell>
              <TableCell>{formatDate(sub.created_at)}</TableCell>
              <TableCell>{formatDate(sub.current_period_end)}</TableCell>
              <TableCell>
                <Button variant="ghost" size="sm" asChild>
                  <Link to={`/admin/subscriptions/${sub.id}`}>View</Link>
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
```

---

### Task 6.2: Create subscription detail page
**Effort:** 6 hours | **Priority:** P1

**File:** `/src/pages/admin/SubscriptionDetail.tsx`

**Sections:**
1. Subscription info
2. User info
3. Entitlements status
4. Payment history
5. Audit log
6. Admin actions

```tsx
export function AdminSubscriptionDetail() {
  const { id } = useParams();

  return (
    <div className="container p-6">
      <Button variant="ghost" asChild>
        <Link to="/admin/subscriptions">← Back</Link>
      </Button>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="entitlements">Entitlements</TabsTrigger>
          <TabsTrigger value="payments">Payments</TabsTrigger>
          <TabsTrigger value="audit">Audit Log</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <SubscriptionOverview subscriptionId={id} />
          <AdminActions subscriptionId={id} />
        </TabsContent>

        <TabsContent value="entitlements">
          <EntitlementsTroubleshooting subscriptionId={id} />
        </TabsContent>

        <TabsContent value="payments">
          <PaymentHistory subscriptionId={id} />
        </TabsContent>

        <TabsContent value="audit">
          <AuditLog subscriptionId={id} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
```

---

### Task 6.3: Create entitlement troubleshooting panel
**Effort:** 5 hours | **Priority:** P1

**File:** `/src/components/admin/EntitlementsTroubleshooting.tsx`

```tsx
export function EntitlementsTroubleshooting({ subscriptionId }) {
  const { data: entitlements } = useQuery({
    queryKey: ['admin-entitlements', subscriptionId],
    queryFn: async () => {
      const { data } = await supabase
        .from('entitlements')
        .select('*')
        .eq('subscription_id', subscriptionId);
      return data;
    },
  });

  const handleRetry = async (entitlementId) => {
    await supabase.functions.invoke('retry-provisioning', {
      body: { entitlement_id: entitlementId },
    });
    toast({ title: 'Retrying provisioning...' });
  };

  const handleForceSync = async () => {
    await supabase.functions.invoke('sync-entitlement-status', {
      body: { subscription_id: subscriptionId },
    });
    toast({ title: 'Force sync initiated' });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Entitlements</CardTitle>
        <Button onClick={handleForceSync}>Force Sync All</Button>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tool</TableHead>
              <TableHead>Tier</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Last Synced</TableHead>
              <TableHead>Error</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {entitlements?.map((ent) => (
              <TableRow key={ent.id}>
                <TableCell>{ent.tool_name}</TableCell>
                <TableCell>{ent.enforcement_tier}</TableCell>
                <TableCell>
                  <Badge variant={ent.status === 'active' ? 'success' : 'destructive'}>
                    {ent.status}
                  </Badge>
                </TableCell>
                <TableCell>{formatDate(ent.last_synced_at)}</TableCell>
                <TableCell>
                  {ent.error_message && (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger>
                          <AlertCircle className="h-4 w-4 text-destructive" />
                        </TooltipTrigger>
                        <TooltipContent>
                          {ent.error_message}
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  )}
                </TableCell>
                <TableCell>
                  {ent.error_message && (
                    <Button size="sm" onClick={() => handleRetry(ent.id)}>
                      Retry
                    </Button>
                  )}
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

### Task 6.4: Create benefit templates management
**Effort:** 6 hours | **Priority:** P2

**File:** `/src/pages/admin/BenefitTemplates.tsx`

CRUD interface for benefit templates:
- List all templates
- Create new template
- Edit existing template
- Configure partner API settings
- Test provisioning

---

### Task 6.5: Create subscription analytics dashboard
**Effort:** 8 hours | **Priority:** P2

**File:** `/src/pages/admin/SubscriptionAnalytics.tsx`

**Metrics:**
- Total active subscriptions
- MRR (Monthly Recurring Revenue)
- New subscriptions this month
- Cancellations this month
- Churn rate
- Revenue by tier
- Charts for trends

```tsx
export function SubscriptionAnalytics() {
  const { data: metrics } = useQuery({
    queryKey: ['subscription-metrics'],
    queryFn: async () => {
      const { data } = await supabase.rpc('get_subscription_metrics');
      return data;
    },
  });

  return (
    <div className="container p-6 space-y-6">
      <h1>Subscription Analytics</h1>

      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Active Subscriptions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{metrics?.active_count}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>MRR</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">${metrics?.mrr?.toLocaleString()}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>New This Month</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{metrics?.new_this_month}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Churn Rate</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{metrics?.churn_rate}%</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Revenue by Tier</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={metrics?.revenue_by_tier}>
              <XAxis dataKey="tier" />
              <YAxis />
              <Bar dataKey="revenue" fill="#8884d8" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
```

---

### Task 6.6: Add manual subscription creation
**Effort:** 4 hours | **Priority:** P2

**Backend:** `/supabase/functions/admin-create-subscription/index.ts`

**Frontend:** Dialog in admin panel

Allows admins to grant subscriptions without Stripe (comps, lifetime deals).

---

### Task 6.7: Create refund processing UI
**Effort:** 6 hours | **Priority:** P2

**Feature:**
- Refund button in subscription detail page
- Calls Stripe API to issue refund
- Cancels subscription
- Deprovisions entitlements
- Logs action

---

## Definition of Done

- ✅ Admin subscriptions list working
- ✅ Subscription detail page complete
- ✅ Entitlement troubleshooting tools functional
- ✅ Analytics dashboard showing metrics
- ✅ Manual subscription creation working
- ✅ Tested with real data

---

## Next Phase

**[Phase 7: Testing & Polish](./PHASE-7-TESTING-POLISH.md)**
