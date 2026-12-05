# Phase 4: Tier Enforcement (Implementation)

**Status:** 🔴 Not Started
**Priority:** P1 - High
**Duration:** 8 days
**Team:** 1 Backend Dev + 1 Frontend Dev
**Prerequisites:** Phases 0-3 complete

---

## Overview

Lock down features based on subscription tier and entitlements. Prevent free users from accessing PRO tools.

### Goals
- Database-level access control (RLS policies)
- Frontend access checking (React hooks)
- Feature gating components
- Usage quotas enforcement

---

## Backend Tasks

### Task 4.1: Create `has_tool_access` RLS function
**Effort:** 4 hours | **Priority:** P0 | **Assignee:** Backend Dev

**File:** `/supabase/migrations/[timestamp]_add_tool_access_enforcement.sql`

```sql
CREATE OR REPLACE FUNCTION has_tool_access(p_user_id UUID, p_tool_name TEXT)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM entitlements e
    JOIN user_subscriptions us ON e.user_id = us.user_id
    WHERE e.user_id = p_user_id
      AND e.tool_name = p_tool_name
      AND e.status = 'active'
      AND us.status = 'active'
      AND (e.valid_until IS NULL OR e.valid_until > now())
  );
$$;
```

---

### Task 4.2: Update tools table RLS policies
**Effort:** 3 hours | **Priority:** P0

```sql
-- Hide pro-only tools from free users
CREATE POLICY "Users see tools they have access to" ON tools
  FOR SELECT
  USING (
    NOT is_pro_only
    OR has_role(auth.uid(), 'admin')
    OR has_tool_access(auth.uid(), title)
  );
```

---

### Task 4.3: Implement usage quotas
**Effort:** 6 hours | **Priority:** P2

Add quota tracking and enforcement.

**Migration:**
```sql
-- Add quota columns
ALTER TABLE user_subscriptions
  ADD COLUMN monthly_token_limit BIGINT,
  ADD COLUMN current_month_tokens BIGINT DEFAULT 0,
  ADD COLUMN last_token_reset TIMESTAMPTZ DEFAULT now();

-- Set tier limits
UPDATE user_subscriptions
SET monthly_token_limit = CASE subscription_tier
  WHEN 'basic' THEN 50000
  WHEN 'pro' THEN 500000
  WHEN 'elite' THEN 2000000
  WHEN 'beast' THEN NULL -- unlimited
END;
```

**Check function:**
```sql
CREATE OR REPLACE FUNCTION check_usage_quota(p_user_id UUID, p_tokens INTEGER)
RETURNS JSONB
AS $$
DECLARE
  v_limit BIGINT;
  v_current BIGINT;
BEGIN
  SELECT monthly_token_limit, current_month_tokens
  INTO v_limit, v_current
  FROM user_subscriptions
  WHERE user_id = p_user_id AND status = 'active';

  IF v_limit IS NULL THEN
    RETURN jsonb_build_object('allowed', true, 'reason', 'unlimited');
  END IF;

  IF v_current + p_tokens > v_limit THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'reason', 'quota_exceeded',
      'limit', v_limit,
      'current', v_current
    );
  END IF;

  RETURN jsonb_build_object('allowed', true);
END;
$$ LANGUAGE plpgsql;
```

---

### Task 4.4: Add quota checking to AI endpoints
**Effort:** 4 hours | **Priority:** P2

Update [tool-chat/index.ts](../../supabase/functions/tool-chat/index.ts):

```typescript
// Before processing request
const { data: quotaCheck } = await supabase.rpc('check_usage_quota', {
  p_user_id: userId,
  p_tokens: estimatedTokens,
});

if (!quotaCheck.allowed) {
  return new Response(
    JSON.stringify({
      error: 'Quota exceeded',
      message: 'Upgrade to PRO for more tokens',
      current: quotaCheck.current,
      limit: quotaCheck.limit,
    }),
    { status: 429 }
  );
}

// After AI response, increment usage
await supabase.rpc('increment_token_usage', {
  p_user_id: userId,
  p_tokens: actualTokens,
});
```

---

## Frontend Tasks

### Task 4.5: Create `useToolAccess` hook
**Effort:** 3 hours | **Priority:** P0 | **Assignee:** Frontend Dev

**File:** `/src/hooks/useToolAccess.ts`

```typescript
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export function useToolAccess(toolName: string) {
  return useQuery({
    queryKey: ['toolAccess', toolName],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return { has_access: false, reason: 'not_authenticated' };

      const { data, error } = await supabase.rpc('check_tool_access', {
        p_user_id: user.id,
        p_tool_name: toolName,
      });

      if (error) throw error;
      return data as { has_access: boolean; reason: string };
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}
```

---

### Task 4.6: Create `<FeatureGate>` component
**Effort:** 4 hours | **Priority:** P1 | **Assignee:** Frontend Dev

**File:** `/src/components/subscription/FeatureGate.tsx`

```tsx
import { useToolAccess } from '@/hooks/useToolAccess';
import { UpgradePrompt } from './UpgradePrompt';
import { Loader2 } from 'lucide-react';

interface FeatureGateProps {
  toolName: string;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function FeatureGate({ toolName, children, fallback }: FeatureGateProps) {
  const { data, isLoading } = useToolAccess(toolName);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="animate-spin" />
      </div>
    );
  }

  if (!data?.has_access) {
    return fallback || <UpgradePrompt feature={toolName} reason={data?.reason} />;
  }

  return <>{children}</>;
}
```

---

### Task 4.7: Create `<UpgradePrompt>` component
**Effort:** 3 hours | **Priority:** P1

**File:** `/src/components/subscription/UpgradePrompt.tsx`

```tsx
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Lock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface UpgradePromptProps {
  feature: string;
  reason?: string;
}

export function UpgradePrompt({ feature, reason }: UpgradePromptProps) {
  const navigate = useNavigate();

  const getMessage = () => {
    switch (reason) {
      case 'no_active_subscription':
        return 'Subscribe to PRO to access this feature.';
      case 'insufficient_tier':
        return 'Upgrade your plan to access this feature.';
      case 'quota_exceeded':
        return 'You've reached your monthly limit. Upgrade for more.';
      default:
        return 'This feature requires a PRO subscription.';
    }
  };

  return (
    <Card className="p-8 text-center">
      <Lock className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
      <h3 className="text-xl font-semibold mb-2">{feature}</h3>
      <p className="text-muted-foreground mb-6">{getMessage()}</p>
      <Button onClick={() => navigate('/pricing')}>
        Upgrade to PRO
      </Button>
    </Card>
  );
}
```

---

### Task 4.8: Wrap features with `<FeatureGate>`
**Effort:** 6 hours | **Priority:** P1

Audit all features and wrap pro-only ones:

```tsx
// Example: VSL Generator
// Before:
<VSLGeneratorForm />

// After:
<FeatureGate toolName="VSL Generator">
  <VSLGeneratorForm />
</FeatureGate>
```

**Files to update:**
- [ ] `/src/pages/tools/VSLGenerator.tsx`
- [ ] `/src/pages/tools/BrandVoiceAnalyzer.tsx`
- [ ] `/src/pages/Workspaces.tsx`
- [ ] `/src/pages/tools/EmailSequences.tsx`
- [ ] Any other pro features

---

### Task 4.9: Hide gated features in navigation
**Effort:** 2 hours | **Priority:** P2

Update [AppSidebar.tsx](../../src/layouts/AppSidebar.tsx):

```tsx
import { useQuery } from '@tanstack/react-query';

function useUserSubscription() {
  return useQuery({
    queryKey: ['userSubscription'],
    queryFn: async () => {
      const { data } = await supabase
        .from('user_subscriptions')
        .select('subscription_tier, status')
        .eq('status', 'active')
        .single();
      return data;
    },
  });
}

// In component
const { data: subscription } = useUserSubscription();

const menuItems = profileMenuItems.filter(item => {
  if (item.requiresPro && subscription?.subscription_tier === 'basic') {
    return false; // Hide pro features from basic users
  }
  return true;
});
```

---

## Testing Checklist

- [ ] Free user cannot see pro tools in nav
- [ ] Free user sees upgrade prompt on pro features
- [ ] Free user cannot query pro tools via API
- [ ] PRO user can access all pro tools
- [ ] Quota enforcement works (return 429 when exceeded)
- [ ] Upgrade prompt links to pricing page
- [ ] Admin can access all features regardless

---

## Definition of Done

- ✅ RLS policies enforcing tool access
- ✅ Frontend hooks checking access
- ✅ FeatureGate component deployed
- ✅ All pro features wrapped
- ✅ Navigation updated
- ✅ Quota system working

---

## Next Phase

**[Phase 5: Member Portal](./PHASE-5-MEMBER-PORTAL.md)**
