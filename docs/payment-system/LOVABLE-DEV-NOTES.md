# Lovable.dev Deployment - Quick Notes

**Platform:** https://lovable.dev
**Your App:** Revven Prompter

---

## What is Lovable.dev?

Lovable.dev is a cloud platform for deploying React applications with:
- **Auto-deployment** from git repository
- **CDN hosting** for global performance
- **Integrated Supabase** connection
- **Environment variable** management
- **Build optimization** automatic

---

## Deployment Flow

### How Deployment Works

```
You make code changes
        │
        ▼
   git commit
        │
        ▼
   git push origin main
        │
        ▼
Lovable.dev detects push
        │
        ▼
Automatic build triggered
        │
        ├─── Install dependencies
        ├─── Run Vite build
        ├─── Optimize assets
        └─── Deploy to CDN
        │
        ▼
    Live in 2-5 minutes!
```

**No manual deployment steps needed!**

---

## Key Differences from Traditional Deployment

### ✅ What Lovable.dev Handles Automatically

- **Frontend builds** (Vite)
- **CDN distribution**
- **HTTPS certificates**
- **Environment variables** (Supabase keys)
- **Build caching**
- **Rollback capability**

### ⚠️ What You Still Manage

- **Supabase database** (migrations, Edge Functions)
- **Stripe configuration** (webhook endpoints, API keys)
- **Git repository** (push to trigger deployment)
- **Environment secrets** (set in dashboards)

---

## Integration with This Project

### Frontend (React + Vite)

**Location:** `/src` directory
- All React components
- Pages, hooks, contexts
- UI components (Shadcn)

**Deployment:**
```bash
# 1. Make changes
# Edit files in /src

# 2. Commit
git add .
git commit -m "Add pricing page"

# 3. Push
git push origin main

# 4. Wait 2-5 minutes
# Check lovable.dev dashboard for status
```

### Backend (Supabase Edge Functions)

**Location:** `/supabase/functions` directory
- Stripe webhook handler
- Checkout session creator
- Entitlement provisioning

**Deployment:**
```bash
# Deploy via Supabase CLI
supabase functions deploy stripe-webhook

# Or deploy all
supabase functions deploy

# NOT handled by lovable.dev - manual step
```

---

## Environment Variables

### Frontend (Lovable.dev)

Usually auto-configured, verify in lovable.dev dashboard:

```bash
VITE_SUPABASE_URL=https://xxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGc...
```

**How to check:**
1. Go to lovable.dev dashboard
2. Click your project
3. Settings → Environment Variables
4. Should see Supabase keys pre-configured

### Backend (Supabase)

Set manually via Supabase dashboard or CLI:

```bash
STRIPE_SECRET_KEY=sk_live_xxx
STRIPE_WEBHOOK_SECRET_LIVE=whsec_xxx
APP_URL=https://your-app.lovable.app
```

**How to set:**
```bash
# Via Supabase CLI
supabase secrets set STRIPE_SECRET_KEY="sk_live_xxx"

# Or via Supabase Dashboard:
# Project Settings > Edge Functions > Secrets
```

---

## Deployment Checklist for Each Phase

### Phase 0-1 (Database)
- [ ] Create migration file locally
- [ ] Test migration on local Supabase
- [ ] Deploy to Supabase (CLI or dashboard)
- [ ] ✅ **No lovable.dev steps** (backend only)

### Phase 2 (Checkout Flow)
- [ ] Deploy Edge Functions to Supabase
- [ ] Create frontend components in `/src`
- [ ] Commit and push to git
- [ ] ✅ **Lovable.dev auto-deploys frontend**
- [ ] Test checkout flow end-to-end

### Phase 3-4 (Entitlements)
- [ ] Deploy provisioning function to Supabase
- [ ] Update frontend with access control
- [ ] Push to git
- [ ] ✅ **Lovable.dev auto-deploys**

### Phase 5 (Member Portal)
- [ ] Deploy SSO gateway to Supabase
- [ ] Create portal pages in `/src`
- [ ] Push to git
- [ ] ✅ **Lovable.dev auto-deploys**

---

## Monitoring Deployments

### Check Lovable.dev Status

**Dashboard View:**
1. Go to: https://lovable.dev/projects/your-project
2. View "Deployments" tab
3. See latest deployment status:
   - 🟢 **Live** - Deployment successful
   - 🟡 **Building** - In progress
   - 🔴 **Failed** - Build error (check logs)

**Build Logs:**
- Click on deployment
- View build output
- Check for errors

### Check Supabase Status

**Edge Functions:**
```bash
# View logs
supabase functions logs stripe-webhook --follow

# Or in dashboard:
# Edge Functions > stripe-webhook > Logs
```

**Database:**
- Supabase Dashboard > Database > Migrations
- Check migration history

---

## Common Issues & Solutions

### Issue: Frontend not updating after push

**Diagnosis:**
- Check lovable.dev deployment status
- Check git push succeeded
- Clear browser cache

**Solution:**
```bash
# 1. Verify push
git log --oneline -1
# Should show your latest commit

# 2. Check lovable.dev dashboard
# Should show new deployment

# 3. Force rebuild (if needed)
git commit --allow-empty -m "Trigger rebuild"
git push origin main

# 4. Hard refresh browser
# Ctrl+Shift+R (Windows/Linux)
# Cmd+Shift+R (Mac)
```

### Issue: Environment variables not working

**Diagnosis:**
- Check lovable.dev environment variables
- Check Supabase secrets
- Check .env.local not committed to git

**Solution:**
```bash
# Frontend: Set in lovable.dev dashboard
# Backend: Set in Supabase

# Verify frontend can access:
console.log(import.meta.env.VITE_SUPABASE_URL);

# If undefined, add to lovable.dev env vars
```

### Issue: Supabase function not updating

**Diagnosis:**
- Edge Functions require manual deployment
- Not auto-deployed by lovable.dev

**Solution:**
```bash
# Deploy manually
supabase functions deploy stripe-webhook

# Verify deployment
supabase functions list
```

---

## Best Practices

### 1. Separate Frontend & Backend Deployments

**Frontend (Auto):**
- Changes in `/src` → push to git → lovable.dev deploys

**Backend (Manual):**
- Changes in `/supabase/functions` → deploy via CLI
- Changes in `/supabase/migrations` → run migration

### 2. Test Locally First

```bash
# Frontend
npm run dev

# Backend (Supabase)
supabase start
supabase functions serve

# Test together
# Frontend → http://localhost:5173
# Backend → http://localhost:54321
```

### 3. Use Feature Branches

```bash
# Create feature branch
git checkout -b feature/pricing-page

# Make changes, commit
git commit -m "Add pricing page"

# Push to preview (if supported)
git push origin feature/pricing-page

# Merge to main when ready
git checkout main
git merge feature/pricing-page
git push origin main
```

### 4. Monitor After Deployment

**After pushing to main:**
- [ ] Check lovable.dev deployment status (2 min)
- [ ] Verify build succeeded
- [ ] Test key user flows
- [ ] Check browser console for errors
- [ ] Monitor Supabase logs (if backend changes)

---

## Useful Commands

```bash
# Frontend (triggers lovable.dev deploy)
git status
git add .
git commit -m "Description"
git push origin main

# Backend (Supabase)
supabase functions deploy stripe-webhook
supabase secrets set KEY="value"
supabase logs --follow

# Local development
npm run dev  # Frontend
supabase start  # Backend
```

---

## URLs to Bookmark

**Lovable.dev:**
- Dashboard: https://lovable.dev/projects/your-project
- Docs: https://docs.lovable.dev

**Supabase:**
- Dashboard: https://supabase.com/dashboard/project/YOUR-PROJECT
- Edge Functions: https://supabase.com/dashboard/project/YOUR-PROJECT/functions
- Database: https://supabase.com/dashboard/project/YOUR-PROJECT/database

**Your App:**
- Production: https://your-app.lovable.app
- Supabase API: https://YOUR-PROJECT-REF.supabase.co

---

## Quick Deployment Checklist

### Every Time You Deploy:

- [ ] Changes committed to git
- [ ] Tests passing locally
- [ ] No console errors
- [ ] Push to main branch
- [ ] Wait for lovable.dev deployment (2-5 min)
- [ ] Check deployment status (lovable.dev dashboard)
- [ ] Test live site
- [ ] If backend changes: Deploy Supabase functions separately

---

**Remember:** Lovable.dev = Frontend only. Supabase = Backend (manual deployment).

**For full deployment guide, see:** [DEPLOYMENT-GUIDE-LOVABLE.md](./DEPLOYMENT-GUIDE-LOVABLE.md)
