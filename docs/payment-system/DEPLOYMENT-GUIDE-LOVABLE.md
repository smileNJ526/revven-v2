# Deployment Guide - Lovable.dev + Supabase

**Platform:** Lovable.dev (Frontend) + Supabase (Backend)
**Last Updated:** 2025-11-05

---

## Architecture Overview

```
┌─────────────────────────┐
│   Lovable.dev Cloud     │
│   (Frontend Hosting)    │
│   - React/Vite app      │
│   - Auto-deployment     │
│   - CDN distribution    │
└──────────┬──────────────┘
           │
           │ API calls
           ▼
┌─────────────────────────┐
│   Supabase Cloud        │
│   - PostgreSQL database │
│   - Edge Functions      │
│   - Auth                │
│   - Storage             │
└──────────┬──────────────┘
           │
           │ Webhooks
           ▼
┌─────────────────────────┐
│   Stripe                │
│   - Payment processing  │
│   - Webhook events      │
└─────────────────────────┘
```

---

## Deployment Workflow

### Frontend (Lovable.dev)

**Automatic Deployment:**
```bash
# 1. Make changes locally
git add .
git commit -m "Your changes"

# 2. Push to repository
git push origin main

# 3. Lovable.dev auto-deploys
# No manual steps needed!
# Check status at: https://lovable.dev/projects/your-project
```

**Deployment Status:**
- Lovable.dev watches your git repository
- Automatically builds and deploys on push to main
- Build typically takes 2-5 minutes
- Check deployment logs in lovable.dev dashboard

**Environment Variables (Frontend):**
Set in lovable.dev dashboard:
```bash
VITE_SUPABASE_URL=https://xxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGc...
```

These are typically auto-configured by lovable.dev integration.

---

### Backend (Supabase)

#### Database Migrations

**Option 1: Supabase Dashboard (Recommended)**
1. Open: https://supabase.com/dashboard/project/YOUR-PROJECT
2. Navigate to: Database > Migrations
3. Click "New Migration"
4. Paste your SQL migration code
5. Click "Run Migration"
6. Verify in "Migration History"

**Option 2: Supabase CLI**
```bash
# Install Supabase CLI (first time)
npm install -g supabase

# Link to your project (first time)
supabase link --project-ref YOUR-PROJECT-REF

# Create migration file
supabase migration new your_migration_name

# Edit file in /supabase/migrations/

# Push to production
supabase db push

# Verify
supabase db inspect tables
```

**Migration Best Practices:**
- Always test migrations locally first
- Create database backup before major migrations
- Include rollback SQL in comments
- Use transactions for multi-step migrations

---

#### Edge Functions Deployment

**Deploy Stripe Webhook Function:**
```bash
# Deploy single function
supabase functions deploy stripe-webhook

# Deploy all functions
supabase functions deploy

# View logs
supabase functions logs stripe-webhook

# Set secrets (environment variables)
supabase secrets set STRIPE_SECRET_KEY=sk_live_xxx
supabase secrets set STRIPE_WEBHOOK_SECRET_LIVE=whsec_xxx
```

**Or via Supabase Dashboard:**
1. Navigate to: Edge Functions
2. Click on function name
3. Click "Deploy"
4. Set secrets in "Secrets" tab

---

## Environment Variables Setup

### Required Environment Variables

**Supabase (Edge Functions):**
```bash
# Stripe credentials
STRIPE_SECRET_KEY=sk_live_xxx
STRIPE_WEBHOOK_SECRET_LIVE=whsec_xxx
STRIPE_WEBHOOK_SECRET_TEST=whsec_xxx

# App configuration
APP_URL=https://your-app.lovable.app
```

**How to Set:**
```bash
# Via CLI
supabase secrets set STRIPE_SECRET_KEY="sk_live_xxx"
supabase secrets set STRIPE_WEBHOOK_SECRET_LIVE="whsec_xxx"
supabase secrets set APP_URL="https://your-app.lovable.app"

# Or via Supabase Dashboard:
# Settings > Edge Functions > Secrets > Add Secret
```

**Lovable.dev (Frontend):**
Usually auto-configured, but verify:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Check in: Lovable.dev Dashboard > Your Project > Settings > Environment Variables

---

## Stripe Webhook Configuration

### Get Webhook Signing Secret

1. Go to Stripe Dashboard: https://dashboard.stripe.com
2. Navigate to: Developers > Webhooks
3. Click "Add endpoint"
4. Enter webhook URL: `https://YOUR-PROJECT-REF.supabase.co/functions/v1/stripe-webhook`
5. Select events to listen to:
   - `checkout.session.completed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.payment_succeeded`
   - `invoice.payment_failed`
6. Click "Add endpoint"
7. Copy the webhook signing secret (starts with `whsec_`)
8. Save to Supabase secrets:
   ```bash
   supabase secrets set STRIPE_WEBHOOK_SECRET_LIVE="whsec_xxx"
   ```

### Test Webhook Locally

```bash
# Install Stripe CLI
# https://stripe.com/docs/stripe-cli

# Login
stripe login

# Forward webhooks to local Supabase
stripe listen --forward-to http://localhost:54321/functions/v1/stripe-webhook

# In another terminal, trigger test event
stripe trigger checkout.session.completed
```

---

## Deployment Checklist

### Phase 0: Foundation Fixes

- [ ] **Database Migration:**
  - [ ] Create `user_subscriptions` table
  - [ ] Create RPC functions
  - [ ] Test migration locally
  - [ ] Create database backup
  - [ ] Deploy to Supabase production
  - [ ] Verify tables exist

- [ ] **Environment Variables:**
  - [ ] Set `STRIPE_SECRET_KEY` in Supabase
  - [ ] Set `STRIPE_WEBHOOK_SECRET_LIVE` in Supabase
  - [ ] Set `APP_URL` in Supabase
  - [ ] Verify frontend env vars in lovable.dev

- [ ] **Stripe Configuration:**
  - [ ] Add webhook endpoint in Stripe
  - [ ] Configure webhook events
  - [ ] Copy signing secret
  - [ ] Test webhook with Stripe CLI

- [ ] **Verification:**
  - [ ] Send test webhook
  - [ ] Check Supabase logs (no errors)
  - [ ] Check Stripe webhook logs (delivery successful)
  - [ ] Query database (subscription created)

---

### Phase 2: Checkout Flow

- [ ] **Backend Deployment:**
  - [ ] Deploy `create-checkout-session` function
  - [ ] Deploy `get-subscription-status` function
  - [ ] Deploy `cancel-subscription` function
  - [ ] Test functions via API

- [ ] **Frontend Deployment:**
  - [ ] Push pricing page to git
  - [ ] Verify lovable.dev auto-deployed
  - [ ] Test checkout flow end-to-end
  - [ ] Test success/cancel pages

- [ ] **Integration Testing:**
  - [ ] Complete test purchase (Stripe test mode)
  - [ ] Verify webhook processes subscription
  - [ ] Verify user sees PRO status
  - [ ] Test cancellation flow

---

## Monitoring & Logs

### Supabase Logs

**View Edge Function Logs:**
```bash
# Via CLI
supabase functions logs stripe-webhook --follow

# Or via Dashboard:
# Edge Functions > stripe-webhook > Logs
```

**View Database Logs:**
```bash
# Via CLI
supabase logs --level info

# Or via Dashboard:
# Project Settings > Logs
```

**Query Recent Webhook Events:**
```sql
-- In Supabase SQL Editor
SELECT
  created_at,
  event_type,
  stripe_event_id,
  new_status,
  user_id
FROM subscription_events
ORDER BY created_at DESC
LIMIT 20;
```

### Lovable.dev Logs

**View Build Logs:**
1. Go to lovable.dev dashboard
2. Click on your project
3. View "Deployments" tab
4. Click on latest deployment
5. View build logs

**View Runtime Logs:**
- Check browser console (F12)
- Frontend errors logged to console
- Network tab shows API calls

---

## Stripe Dashboard Monitoring

**Check Webhook Delivery:**
1. Stripe Dashboard > Developers > Webhooks
2. Click on your webhook endpoint
3. View "Webhook attempts" tab
4. Check for successful deliveries (200 status)

**Common Webhook Issues:**
- **401 Unauthorized:** Check webhook secret is correct
- **500 Internal Error:** Check Supabase function logs
- **Timeout:** Function taking > 10 seconds (increase processing speed)

---

## Rollback Procedures

### Rollback Database Migration

```sql
-- In Supabase SQL Editor
-- Run rollback SQL (save in each migration file)
DROP TABLE IF EXISTS user_subscriptions CASCADE;
DROP FUNCTION IF EXISTS sync_subscription_to_role CASCADE;
DROP TYPE IF EXISTS subscription_tier CASCADE;
```

### Rollback Frontend Deployment

**Via Lovable.dev:**
1. Go to lovable.dev dashboard
2. Navigate to "Deployments"
3. Find previous stable deployment
4. Click "Rollback to this version"

**Via Git:**
```bash
# Revert last commit
git revert HEAD
git push origin main

# Lovable.dev will auto-deploy reverted version
```

### Rollback Edge Function

```bash
# Via CLI (deploy previous version)
git checkout <previous-commit>
supabase functions deploy stripe-webhook
git checkout main

# Or via Supabase Dashboard:
# Edge Functions > stripe-webhook > Versions > Select previous
```

---

## Performance Optimization

### Lovable.dev (Frontend)

**Build Optimization:**
- Tree-shaking enabled by default
- Code splitting automatic
- CDN caching automatic
- Gzip compression automatic

**Tips:**
- Lazy load routes with React.lazy()
- Optimize images (WebP format)
- Use React Query for API caching
- Minimize bundle size

### Supabase (Backend)

**Database Optimization:**
- Create indexes on foreign keys (done in migrations)
- Use RLS policies efficiently
- Enable statement timeout (prevent long queries)
- Monitor slow query log

**Edge Function Optimization:**
- Keep functions stateless
- Cache database queries where appropriate
- Use connection pooling (automatic)
- Minimize cold start time

---

## Security Checklist

- [ ] **Stripe:**
  - [ ] Webhook secret stored securely (not in code)
  - [ ] Webhook signature verification enabled
  - [ ] Test mode separated from live mode
  - [ ] API keys have correct permissions

- [ ] **Supabase:**
  - [ ] RLS policies enabled on all tables
  - [ ] Service role key not exposed to frontend
  - [ ] Edge functions require authentication
  - [ ] Database backups enabled

- [ ] **Lovable.dev:**
  - [ ] Environment variables not committed to git
  - [ ] Production URLs use HTTPS
  - [ ] CORS configured correctly
  - [ ] No sensitive data in frontend code

---

## Troubleshooting

### Issue: Webhook not receiving events

**Diagnosis:**
1. Check Stripe webhook dashboard (attempts tab)
2. Check Supabase function logs
3. Verify webhook URL is correct
4. Test with Stripe CLI

**Solution:**
```bash
# Test webhook URL manually
curl -X POST https://YOUR-PROJECT.supabase.co/functions/v1/stripe-webhook \
  -H "Content-Type: application/json" \
  -d '{"type": "ping"}'

# Should return 200 (or 400 with "invalid signature" - that's OK!)
```

---

### Issue: Migration fails

**Diagnosis:**
1. Check Supabase migration logs
2. Verify SQL syntax
3. Check for conflicting table names

**Solution:**
```sql
-- Run migration manually in SQL Editor
-- Fix errors one by one
-- Test each statement separately
```

---

### Issue: Frontend not updating

**Diagnosis:**
1. Check lovable.dev deployment status
2. Clear browser cache
3. Check git push succeeded

**Solution:**
```bash
# Trigger rebuild
git commit --allow-empty -m "Trigger rebuild"
git push origin main

# Or rebuild in lovable.dev dashboard
```

---

## Support Resources

**Lovable.dev:**
- Documentation: https://docs.lovable.dev
- Support: support@lovable.dev
- Community: [Discord/Slack link]

**Supabase:**
- Documentation: https://supabase.com/docs
- Support: https://supabase.com/support
- Community: https://github.com/supabase/supabase/discussions

**Stripe:**
- Documentation: https://stripe.com/docs
- Support: https://support.stripe.com
- API Reference: https://stripe.com/docs/api

---

## Quick Commands Reference

```bash
# Supabase
supabase link --project-ref YOUR-REF
supabase db push
supabase functions deploy stripe-webhook
supabase secrets set KEY="value"
supabase logs --follow

# Git (triggers lovable.dev deploy)
git add .
git commit -m "Description"
git push origin main

# Stripe CLI
stripe login
stripe listen --forward-to http://localhost:54321/functions/v1/stripe-webhook
stripe trigger checkout.session.completed
```

---

**Last Updated:** 2025-11-05
**Maintained By:** Development Team
