import { useEffect, useState } from "react";
import { Link } from "react-router";
import {
  ArrowLeft,
  Flame,
  Star,
  Target,
  Trophy,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useAllBadges, useUserBadges } from "@/hooks/useCommunityStats";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import V2Layout from "@/components/v2/V2Layout";
import { V2LoadingState } from "@/components/v2/states/V2States";
import { V2BadgeCard } from "@/components/v2/members/V2BadgeCard";
import { V2BadgeUnlockAnimation } from "@/components/v2/badges/V2BadgeUnlockAnimation";

/**
 * v2 port of src/pages/AllBadges.tsx (Sidebar > Achievements > "Badges";
 * v1 route "/badges" -> AllBadges).
 *
 * Strict data + UX parity with v1:
 *  - Badges via useAllBadges() + earned set from useUserBadges() (same hooks,
 *    same earned/locked derivation via ub.badges?.id).
 *  - Same category grouping (badge.category || "other").
 *  - Same rarity sort within each category using RARITY_ORDER.
 *  - Same rarity progress overview (earned/total per rarity).
 *  - Same category tabs (defaultValue = first category), same empty state.
 *  - Same loading semantics (single spinner while either query loads) — mapped
 *    to the v2 loading state component.
 *
 * Unlock animation (parity of trigger + timing):
 *  - v1 shows the badge unlock animation globally via CelebrationProvider +
 *    useCelebrationListener, which subscribes to realtime `activity_feed`
 *    INSERTs where event_type === "badge_earned" and reads
 *    event_data.{badge_name, badge_icon, badge_rarity}. There is NO
 *    "unnotified user_badges / mark-notified" mechanism in v1 for badges —
 *    the trigger is purely the realtime activity_feed event. This page mirrors
 *    that trigger condition (same table/event/filter/fields) and the v2 unlock
 *    animation preserves v1's exact timers (200 / 3500 / 4000 ms), restyled
 *    with v2 tokens + motion-reduce. The global v1 celebration is unchanged.
 *
 * Restyled with shadcn primitives + v2 semantic tokens only. v1 files untouched.
 */

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  streak: Flame,
  xp: Zap,
  prompts: Star,
  community: Target,
  special: Trophy,
};

const RARITY_ORDER = ["common", "rare", "epic", "legendary"];

export default function V2Badges() {
  return (
    <V2Layout>
      <V2BadgesContent />
    </V2Layout>
  );
}

function V2BadgesContent() {
  const { data: allBadges, isLoading: badgesLoading } = useAllBadges();
  const { data: userBadges, isLoading: userBadgesLoading } = useUserBadges();
  const unlock = useBadgeUnlockListener();

  if (badgesLoading || userBadgesLoading) {
    return <V2LoadingState message="Loading badges…" />;
  }

  const earnedBadgeIds = new Set(userBadges?.map((ub) => ub.badges?.id));

  // Group badges by category (parity with v1).
  const badgesByCategory = (allBadges || []).reduce(
    (acc, badge) => {
      const category = badge.category || "other";
      if (!acc[category]) acc[category] = [];
      acc[category].push(badge);
      return acc;
    },
    {} as Record<string, NonNullable<typeof allBadges>>,
  );

  // Sort badges within each category by rarity (parity with v1).
  Object.keys(badgesByCategory).forEach((category) => {
    badgesByCategory[category]?.sort((a, b) => {
      const aRarity = RARITY_ORDER.indexOf(a.rarity || "common");
      const bRarity = RARITY_ORDER.indexOf(b.rarity || "common");
      return aRarity - bRarity;
    });
  });

  const categories = Object.keys(badgesByCategory);
  const earnedCount = userBadges?.length || 0;
  const totalCount = allBadges?.length || 0;

  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-10">
      {/* Unlock animation — same trigger/timing as v1, restyled with tokens */}
      {unlock && (
        <V2BadgeUnlockAnimation
          key={unlock.key}
          badgeName={unlock.badgeName}
          badgeIcon={unlock.badgeIcon}
          rarity={unlock.rarity}
        />
      )}

      {/* Header */}
      <div className="mb-8 flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild aria-label="Go back">
          <Link to="/v2/home">
            <ArrowLeft className="h-5 w-5" aria-hidden />
          </Link>
        </Button>
        <div>
          <div className="mb-1 flex items-center gap-2">
            <Trophy className="h-6 w-6 text-primary" aria-hidden />
            <h1 className="text-3xl font-semibold tracking-tight">
              All Badges
            </h1>
          </div>
          <p className="text-muted-foreground">
            You've earned {earnedCount} of {totalCount} badges
          </p>
        </div>
      </div>

      {/* Progress Overview */}
      <Card className="mb-8">
        <CardContent className="py-6">
          <div className="flex flex-wrap justify-center gap-6">
            {RARITY_ORDER.map((rarity) => {
              const total =
                allBadges?.filter((b) => b.rarity === rarity).length || 0;
              const earned =
                allBadges?.filter(
                  (b) => b.rarity === rarity && earnedBadgeIds.has(b.id),
                ).length || 0;

              return (
                <div key={rarity} className="text-center">
                  <p className="text-2xl font-bold text-foreground">
                    {earned}/{total}
                  </p>
                  <p className="text-sm capitalize text-muted-foreground">
                    {rarity}
                  </p>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Badges by Category */}
      {allBadges?.length ? (
        <Tabs defaultValue={categories[0] || "all"}>
          <TabsList className="mb-6 flex h-auto flex-wrap gap-1">
            {categories.map((category) => {
              const Icon = CATEGORY_ICONS[category] || Trophy;
              return (
                <TabsTrigger
                  key={category}
                  value={category}
                  className="capitalize"
                >
                  <Icon className="mr-1 h-4 w-4" aria-hidden />
                  {category}
                </TabsTrigger>
              );
            })}
          </TabsList>

          {categories.map((category) => (
            <TabsContent key={category} value={category}>
              <div className="grid grid-cols-4 gap-4 sm:grid-cols-6 md:grid-cols-8">
                {badgesByCategory[category]?.map((badge) => (
                  <V2BadgeCard
                    key={badge.id}
                    badge={badge}
                    earned={earnedBadgeIds.has(badge.id)}
                  />
                ))}
              </div>
            </TabsContent>
          ))}
        </Tabs>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <Trophy
              className="mx-auto mb-4 h-12 w-12 text-muted-foreground"
              aria-hidden
            />
            <h3 className="mb-2 text-lg font-medium">No badges available</h3>
            <p className="text-muted-foreground">Badges will be added soon!</p>
          </CardContent>
        </Card>
      )}
    </main>
  );
}

interface UnlockState {
  key: string;
  badgeName: string;
  badgeIcon: string;
  rarity?: string;
}

/**
 * Mirrors v1's badge unlock trigger (useCelebrationListener) exactly: subscribe
 * to realtime `activity_feed` INSERTs for the current user, and when an event
 * with event_type === "badge_earned" arrives, surface the unlock animation
 * using event_data.{badge_name, badge_icon, badge_rarity} (with the same
 * "🏅" icon fallback as v1). No unnotified/mark-notified query is used because
 * v1 has none for badges — the realtime event IS the trigger.
 */
function useBadgeUnlockListener(): UnlockState | null {
  const { user } = useAuth();
  const [unlock, setUnlock] = useState<UnlockState | null>(null);

  useEffect(() => {
    if (!user?.id) return;

    const channel = supabase
      .channel(`v2-badge-unlock-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "activity_feed",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const { event_type, event_data } = payload.new as {
            event_type: string;
            event_data: Record<string, unknown>;
          };

          if (event_type === "badge_earned") {
            setUnlock({
              key: `${Date.now()}-${Math.random()}`,
              badgeName: event_data.badge_name as string,
              badgeIcon: (event_data.badge_icon as string) || "🏅",
              rarity: event_data.badge_rarity as string,
            });
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  return unlock;
}
