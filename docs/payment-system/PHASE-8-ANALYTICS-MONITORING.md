# Phase 8: Analytics & Monitoring

**Status:** 🔴 Not Started
**Priority:** P3 - Normal
**Duration:** 4 days
**Team:** DevOps + Backend Dev
**Prerequisites:** Phases 0-7 complete

---

## Overview

Set up observability, alerting, and business metrics tracking to ensure system health and track revenue.

---

## Logging & Alerting

### Task 8.1: Set up Stripe webhook monitoring
**Effort:** 3 hours | **Priority:** P2 | **Assignee:** DevOps

**Objectives:**
- Monitor webhook success/failure rate
- Alert on consecutive failures
- Alert on signature verification failures
- Centralized logging

**Implementation:**

**1. Webhook Dashboard (Grafana/DataDog):**
```
Metrics to track:
- Webhook success rate (target: 99%+)
- Webhook processing latency (p50, p95, p99)
- Failure count by event type
- Signature verification failures
```

**2. Alerts:**
```yaml
# Example alert config
alerts:
  - name: "Stripe Webhook Failures"
    condition: "failure_rate > 5% for 5 minutes"
    severity: "high"
    notification: "#alerts-slack-channel"

  - name: "Webhook Signature Failures"
    condition: "signature_failures > 3 in 10 minutes"
    severity: "critical"
    notification: "pagerduty"
```

**3. Structured Logging:**
```typescript
// In webhook handler
console.log(JSON.stringify({
  timestamp: new Date().toISOString(),
  event_type: event.type,
  event_id: event.id,
  user_id: metadata.user_id,
  status: 'success',
  duration_ms: processingTime,
}));
```

**4. Log Retention:**
- Keep webhook logs for 90 days
- Archive to S3 after 30 days

---

### Task 8.2: Set up entitlement provisioning monitoring
**Effort:** 3 hours | **Priority:** P2 | **Assignee:** DevOps

**Metrics:**
```
- Provisioning success rate by tier
- Provisioning latency
- Retry queue depth
- Partner API uptime
- Failed provisioning by tool
```

**Alerts:**
```yaml
- name: "Provisioning Failure Spike"
  condition: "failure_rate > 10% for 15 minutes"
  severity: "high"

- name: "Partner API Down"
  condition: "partner_api_errors > 5 in 5 minutes"
  severity: "high"

- name: "Retry Queue Backlog"
  condition: "retry_queue_size > 50"
  severity: "medium"
```

**Dashboard Widgets:**
- Provisioning success rate (gauge)
- Failed provisions by tool (bar chart)
- Retry queue size over time (line chart)
- Partner API health (status grid)

---

### Task 8.3: Create health check endpoint
**Effort:** 2 hours | **Priority:** P2 | **Assignee:** Backend Dev

**File:** `/supabase/functions/health-check/index.ts`

```typescript
Deno.serve(async (req) => {
  const health = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    checks: {},
  };

  // Check database connectivity
  try {
    await supabase.from('user_subscriptions').select('id').limit(1);
    health.checks.database = { status: 'up' };
  } catch (error) {
    health.status = 'degraded';
    health.checks.database = { status: 'down', error: error.message };
  }

  // Check Stripe API
  try {
    await stripe.customers.list({ limit: 1 });
    health.checks.stripe = { status: 'up' };
  } catch (error) {
    health.status = 'degraded';
    health.checks.stripe = { status: 'down', error: error.message };
  }

  // Check partner APIs
  for (const partner of partnerAPIs) {
    try {
      await fetch(partner.healthUrl);
      health.checks[partner.name] = { status: 'up' };
    } catch (error) {
      health.checks[partner.name] = { status: 'down' };
    }
  }

  const statusCode = health.status === 'healthy' ? 200 : 503;
  return new Response(JSON.stringify(health), {
    status: statusCode,
    headers: { 'Content-Type': 'application/json' },
  });
});
```

**Integration:**
- Add endpoint to UptimeRobot or Pingdom
- Check every 5 minutes
- Alert if down for > 2 checks

---

## Business Metrics

### Task 8.4: Set up revenue tracking
**Effort:** 4 hours | **Priority:** P2 | **Assignee:** Backend Dev

**Metrics to Track:**

**1. MRR (Monthly Recurring Revenue):**
```sql
CREATE OR REPLACE FUNCTION calculate_mrr()
RETURNS NUMERIC
AS $$
SELECT SUM(
  CASE subscription_tier
    WHEN 'pro' THEN 29.00
    WHEN 'elite' THEN 79.00
    WHEN 'beast' THEN 199.00
    ELSE 0
  END
)
FROM user_subscriptions
WHERE status = 'active'
  AND subscription_source = 'stripe';
$$ LANGUAGE SQL;
```

**2. ARR (Annual Recurring Revenue):**
```sql
CREATE OR REPLACE FUNCTION calculate_arr()
RETURNS NUMERIC
AS $$
SELECT calculate_mrr() * 12;
$$ LANGUAGE SQL;
```

**3. Churn Rate:**
```sql
CREATE OR REPLACE FUNCTION calculate_churn_rate(month DATE)
RETURNS NUMERIC
AS $$
WITH
  start_of_month AS (
    SELECT COUNT(*) as count
    FROM user_subscriptions
    WHERE status = 'active'
      AND created_at < month
  ),
  canceled_in_month AS (
    SELECT COUNT(*) as count
    FROM user_subscriptions
    WHERE status = 'canceled'
      AND canceled_at >= month
      AND canceled_at < (month + INTERVAL '1 month')
  )
SELECT
  (canceled_in_month.count::NUMERIC / NULLIF(start_of_month.count, 0)) * 100
FROM start_of_month, canceled_in_month;
$$ LANGUAGE SQL;
```

**4. LTV (Lifetime Value):**
```sql
-- Average subscription lifetime
CREATE OR REPLACE FUNCTION calculate_avg_ltv()
RETURNS NUMERIC
AS $$
WITH subscription_lifetimes AS (
  SELECT
    user_id,
    subscription_tier,
    EXTRACT(EPOCH FROM (canceled_at - created_at)) / 86400 as days_active
  FROM user_subscriptions
  WHERE status = 'canceled'
    AND canceled_at IS NOT NULL
)
SELECT
  AVG(days_active / 30) * -- avg months
  CASE subscription_tier
    WHEN 'pro' THEN 29
    WHEN 'elite' THEN 79
    WHEN 'beast' THEN 199
  END
FROM subscription_lifetimes;
$$ LANGUAGE SQL;
```

**5. Dashboard View:**
```sql
CREATE OR REPLACE VIEW subscription_metrics AS
SELECT
  calculate_mrr() as mrr,
  calculate_arr() as arr,
  calculate_churn_rate(date_trunc('month', CURRENT_DATE)) as churn_rate_current_month,
  calculate_avg_ltv() as avg_ltv,
  (SELECT COUNT(*) FROM user_subscriptions WHERE status = 'active') as active_subscriptions,
  (SELECT COUNT(*) FROM user_subscriptions WHERE created_at >= date_trunc('month', CURRENT_DATE)) as new_this_month,
  (SELECT COUNT(*) FROM user_subscriptions WHERE canceled_at >= date_trunc('month', CURRENT_DATE)) as canceled_this_month;
```

**Sync to Analytics Platform:**
- Export daily to Mixpanel/Amplitude/Segment
- Send weekly report email to stakeholders

---

### Task 8.5: Create customer success alerts
**Effort:** 3 hours | **Priority:** P3 | **Assignee:** Backend Dev

**Proactive Alerts:**

**1. High-value customer canceled:**
```sql
-- Trigger on subscription cancellation
CREATE OR REPLACE FUNCTION notify_high_value_cancellation()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.subscription_tier IN ('elite', 'beast') THEN
    -- Send Slack notification
    PERFORM net.http_post(
      url := 'https://hooks.slack.com/services/YOUR_WEBHOOK',
      body := jsonb_build_object(
        'text', format('⚠️ High-value customer canceled: %s (%s tier)',
          (SELECT email FROM profiles WHERE id = OLD.user_id),
          OLD.subscription_tier
        )
      )
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER high_value_cancellation_alert
AFTER UPDATE OF status ON user_subscriptions
FOR EACH ROW
WHEN (NEW.status = 'canceled' AND OLD.status != 'canceled')
EXECUTE FUNCTION notify_high_value_cancellation();
```

**2. Payment failure alert:**
```sql
-- After 2 consecutive failures
SELECT
  u.email,
  us.subscription_tier,
  us.stripe_customer_id
FROM user_subscriptions us
JOIN profiles u ON us.user_id = u.id
WHERE us.status = 'past_due'
  AND (
    SELECT COUNT(*)
    FROM payment_history ph
    WHERE ph.user_id = us.user_id
      AND ph.status = 'failed'
      AND ph.created_at > NOW() - INTERVAL '7 days'
  ) >= 2;
```

**3. Inactive user (churn risk):**
```sql
-- Users who haven't used any tool in 30 days
SELECT
  u.email,
  us.subscription_tier,
  MAX(ul.created_at) as last_activity
FROM user_subscriptions us
JOIN profiles u ON us.user_id = u.id
LEFT JOIN usage_logs ul ON us.user_id = ul.user_id
WHERE us.status = 'active'
GROUP BY u.email, us.subscription_tier
HAVING MAX(ul.created_at) < NOW() - INTERVAL '30 days'
   OR MAX(ul.created_at) IS NULL;
```

**Delivery:**
- Daily digest email to customer success team
- Slack notifications for critical alerts

---

## Operational Dashboards

### Task 8.6: Create operations dashboard
**Effort:** 4 hours | **Priority:** P3 | **Assignee:** DevOps

**Grafana/DataDog Dashboard:**

**Panels:**
1. **System Health**
   - Database connections
   - Edge function uptime
   - Webhook processing latency

2. **Business Metrics**
   - Active subscriptions (gauge)
   - MRR (gauge)
   - New signups today (counter)
   - Churn rate this month (gauge)

3. **Entitlements**
   - Active entitlements by tier (pie chart)
   - Failed provisions (counter)
   - Retry queue size (graph)

4. **Errors**
   - Webhook failures (graph)
   - API errors (graph)
   - Partner API downtime (status grid)

5. **User Activity**
   - Daily active users (graph)
   - Tool usage by tier (bar chart)
   - Token consumption (graph)

---

## Documentation

### Task 8.7: Create runbook
**Effort:** 4 hours | **Priority:** P2 | **Assignee:** Tech Lead

**File:** `/docs/payment-system/RUNBOOK.md`

**Sections:**

**1. Common Issues & Resolutions:**
- Webhook processing failures
- Provisioning errors
- Payment failures
- Sync issues

**2. Emergency Procedures:**
- Disable webhooks temporarily
- Manual provisioning
- Refund process
- Data recovery

**3. Monitoring & Alerts:**
- Where to find logs
- How to interpret alerts
- Escalation paths

**4. Database Operations:**
- Safe queries to run
- Backup/restore process
- Manual data fixes

---

## Definition of Done

- ✅ Webhook monitoring dashboard live
- ✅ Entitlement provisioning alerts configured
- ✅ Health check endpoint deployed
- ✅ Revenue metrics calculated and tracked
- ✅ Customer success alerts active
- ✅ Operations dashboard created
- ✅ Runbook documented
- ✅ 24-hour burn-in period completed

---

## Post-Launch Checklist

After all phases complete:

- [ ] All tests passing
- [ ] Monitoring dashboards live
- [ ] Alerts tested and working
- [ ] Documentation complete
- [ ] Team trained on runbook
- [ ] Support documentation created
- [ ] Marketing materials ready
- [ ] Email campaigns scheduled
- [ ] Stripe in live mode
- [ ] Final UAT sign-off
- [ ] Go-live approval from stakeholders

**🚀 READY FOR LAUNCH!**
