import type { ReactNode } from "react";
import { useUserProfile } from "@/hooks/useUserProfile";
import V2Layout from "@/components/v2/V2Layout";
import { V2LoadingState } from "@/components/v2/states/V2States";
import { V2LockedState, hasTier, type V2Tier } from "./V2TierLock";

/**
 * Route-level plan gate for the 2.0 app, mirroring the 1.0 rules: Elite and
 * above for chat, creator, tools and community; Beast for competitor
 * intelligence and funnel blueprints. Admins always pass. Locked members see
 * the upgrade prompt inside the normal 2.0 shell so they can keep navigating.
 */
export function V2PlanRoute({
  tier,
  feature,
  children,
}: {
  tier: V2Tier;
  /** Shown on the locked screen, e.g. "Chat", "Creator Studio". */
  feature: string;
  children: ReactNode;
}) {
  const { data: profile, isLoading } = useUserProfile();

  if (isLoading) {
    return (
      <div className="v2-theme">
        <V2LoadingState fullPage />
      </div>
    );
  }

  if (hasTier(profile, tier, { adminOverride: true })) return <>{children}</>;

  return (
    <V2Layout>
      <V2LockedState requiredTier={tier} featureName={feature} />
    </V2Layout>
  );
}
