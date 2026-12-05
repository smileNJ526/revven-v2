import type { ReactNode } from "react";
import { Link } from "react-router";
import { Crown, Lock, Sparkles, Zap } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/**
 * Shared v2 tier-lock / upgrade prompt components.
 * shadcn primitives + v2 theme tokens only; use inside `.v2-theme`.
 *
 * Gating logic itself stays where it is today (boolean flags from
 * `useUserProfile`: is_elite / is_beast / is_admin) — these components only
 * standardize the locked-state UI. Use `hasTier` as the shared check.
 */

export type V2Tier = "basic" | "elite" | "beast";

export interface TierFlags {
  is_elite?: boolean | null;
  is_beast?: boolean | null;
  is_admin?: boolean | null;
}

const TIER_RANK: Record<V2Tier, number> = { basic: 0, elite: 1, beast: 2 };

export const TIER_LABELS: Record<V2Tier, string> = {
  basic: "Basic",
  elite: "Elite",
  beast: "Beast",
};

const TIER_ICONS: Record<V2Tier, typeof Zap> = {
  basic: Sparkles,
  elite: Zap,
  beast: Crown,
};

/**
 * Highest tier the profile's subscription flags grant.
 * Mirrors v1 semantics exactly: only `is_beast` / `is_elite` count —
 * admin role does NOT imply a tier (v1 checks like `!is_elite && !is_beast`
 * ignore admin, and this helper must be a drop-in for them).
 */
export function getTier(profile: TierFlags | null | undefined): V2Tier {
  if (profile?.is_beast) return "beast";
  if (profile?.is_elite) return "elite";
  return "basic";
}

/**
 * Shared entitlement check: does the profile meet the required tier?
 * Defaults to strict v1 flag semantics. Pass `{ adminOverride: true }` ONLY
 * on surfaces that already grant admins access regardless of tier.
 */
export function hasTier(
  profile: TierFlags | null | undefined,
  required: V2Tier,
  options?: { adminOverride?: boolean },
): boolean {
  if (options?.adminOverride && profile?.is_admin) return true;
  return TIER_RANK[getTier(profile)] >= TIER_RANK[required];
}

export const UPGRADE_ROUTE = "/v2/billing";

/* --------------------------------- Tier badge -------------------------------- */

export function V2TierBadge({
  tier,
  className,
}: {
  tier: V2Tier;
  className?: string;
}) {
  const Icon = TIER_ICONS[tier];
  return (
    <Badge
      variant="secondary"
      className={cn("gap-1 text-[10px] uppercase tracking-wide", className)}
    >
      <Icon className="h-3 w-3" aria-hidden />
      {TIER_LABELS[tier]}
    </Badge>
  );
}

/* ------------------------------ Upgrade CTA ---------------------------------- */

function UpgradeButton({
  requiredTier,
  size = "default",
}: {
  requiredTier: V2Tier;
  size?: "sm" | "default";
}) {
  return (
    <Button asChild size={size} className="gap-2">
      <Link to={UPGRADE_ROUTE}>
        <Zap className="h-4 w-4" aria-hidden />
        Upgrade to {TIER_LABELS[requiredTier]}
      </Link>
    </Button>
  );
}

/* ------------------------------ Locked state --------------------------------- */

/**
 * Full locked state for a gated page or major section.
 * Render this INSTEAD of the gated content when `hasTier(...)` is false.
 */
export function V2LockedState({
  requiredTier,
  featureName,
  description,
  fullPage = false,
  className,
}: {
  requiredTier: V2Tier;
  /** e.g. "Morph Me", "Competitor Intelligence" */
  featureName: string;
  description?: ReactNode;
  fullPage?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-4 text-center",
        fullPage ? "min-h-screen bg-background p-4" : "py-16",
        className,
      )}
    >
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Lock className="h-7 w-7" aria-hidden />
      </span>
      <div className="space-y-1.5">
        <div className="flex items-center justify-center gap-2">
          <p className="text-lg font-semibold text-foreground">{featureName}</p>
          <V2TierBadge tier={requiredTier} />
        </div>
        <div className="mx-auto max-w-sm text-sm text-muted-foreground">
          {description ?? (
            <>
              {featureName} is available on the {TIER_LABELS[requiredTier]} plan
              {requiredTier === "elite" ? " and above" : ""}.
            </>
          )}
        </div>
      </div>
      <UpgradeButton requiredTier={requiredTier} />
    </div>
  );
}

/**
 * Convenience gate: renders children when entitled, otherwise the locked state.
 * Pure presentational branching — no entitlement logic beyond `hasTier`.
 */
export function V2TierGate({
  profile,
  requiredTier,
  featureName,
  description,
  fullPage,
  adminOverride = false,
  children,
}: {
  profile: TierFlags | null | undefined;
  requiredTier: V2Tier;
  featureName: string;
  description?: ReactNode;
  fullPage?: boolean;
  /** Grant admins access regardless of tier (only where v1 already does). */
  adminOverride?: boolean;
  children: ReactNode;
}) {
  if (hasTier(profile, requiredTier, { adminOverride })) return <>{children}</>;
  return (
    <V2LockedState
      requiredTier={requiredTier}
      featureName={featureName}
      description={description}
      fullPage={fullPage}
    />
  );
}

/* ------------------------------ Locked card ---------------------------------- */

/**
 * Compact locked treatment for cards in a grid (e.g. tool catalog).
 * Wrap the card content; it dims the content and overlays a lock + tier badge.
 */
export function V2LockedCard({
  requiredTier,
  children,
  className,
}: {
  requiredTier: V2Tier;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card
      className={cn("relative overflow-hidden", className)}
      aria-disabled="true"
      data-locked="true"
    >
      {/* `inert` removes descendants from tab order and the a11y tree */}
      <div
        className="pointer-events-none select-none opacity-45"
        aria-hidden
        // @ts-expect-error — `inert` is a valid DOM attribute; React types lag behind
        inert=""
      >
        {children}
      </div>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-background/60 backdrop-blur-[2px]">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Lock className="h-4 w-4" aria-hidden />
        </span>
        <V2TierBadge tier={requiredTier} />
        <span className="sr-only">
          Locked — requires the {TIER_LABELS[requiredTier]} plan
        </span>
      </div>
    </Card>
  );
}

/* ---------------------------- Inline upgrade prompt -------------------------- */

/**
 * Inline banner for partially-available surfaces (e.g. quota exceeded,
 * premium option inside an otherwise available tool).
 */
export function V2UpgradePrompt({
  requiredTier,
  title,
  description,
  className,
}: {
  requiredTier: V2Tier;
  title?: string;
  description?: ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("border-primary/30 bg-primary/5", className)}>
      <CardContent className="flex flex-col items-start gap-3 p-4 sm:flex-row sm:items-center">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Lock className="h-4 w-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="text-sm font-semibold text-foreground">
            {title ?? `Unlock this with ${TIER_LABELS[requiredTier]}`}
          </p>
          {description && (
            <div className="text-xs text-muted-foreground">{description}</div>
          )}
        </div>
        <UpgradeButton requiredTier={requiredTier} size="sm" />
      </CardContent>
    </Card>
  );
}
