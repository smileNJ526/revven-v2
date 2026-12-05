import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { ArrowLeft, Trophy, Zap, Target, Star, Flame } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  useCommunityStats,
  useUserBadges,
  useAllBadges,
  getXPForNextLevel,
  XP_THRESHOLDS,
} from "@/hooks/useCommunityStats";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import V2Layout from "@/components/v2/V2Layout";
import { V2LoadingState } from "@/components/v2/states/V2States";
import { V2MemberRankBadge } from "@/components/v2/members/V2MemberRankBadge";
import { V2StreakCounter } from "@/components/v2/members/V2StreakCounter";
import { V2BadgeCard } from "@/components/v2/members/V2BadgeCard";

/**
 * v2 port of src/pages/MyRank.tsx ("My Progress" — Sidebar > Achievements).
 * Strict data parity with v1:
 *  - Community stats via useCommunityStats() (level, rank_name, current_xp,
 *    total_xp, badge_count, prompt_count, longest_streak).
 *  - Badges via useUserBadges() + all badges via useAllBadges(); same
 *    earned/locked derivation and category grouping.
 *  - XP history via queryKey ["xp-transactions", user.id] on `xp_transactions`,
 *    eq user_id, order created_at desc, limit 20 (identical params).
 *  - Level guide from XP_THRESHOLDS with the same current/completed logic.
 *  - XP/level/milestone math is reused read-only from useCommunityStats
 *    (getXPForNextLevel) — NO calculation logic duplicated or changed.
 *  - Same four tabs: My Badges / Locked Badges / XP History / Level Guide.
 * Restyled with shadcn primitives + v2 semantic tokens only (polished rank/XP
 * visuals are the sanctioned improvement). v1 files left untouched.
 */

export default function V2MyProgress() {
  return (
    <V2Layout>
      <V2MyProgressContent />
    </V2Layout>
  );
}

function V2MyProgressContent() {
  const { user } = useAuth();
  const { data: stats, isLoading: statsLoading } = useCommunityStats();
  const { data: userBadges, isLoading: badgesLoading } = useUserBadges();
  const { data: allBadges } = useAllBadges();

  // Fetch XP transactions — identical query to v1.
  const { data: xpTransactions } = useQuery({
    queryKey: ["xp-transactions", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const { data, error } = await supabase
        .from("xp_transactions")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id,
  });

  if (statsLoading || badgesLoading) {
    return <V2LoadingState message="Loading your progress…" />;
  }

  const xpProgress = stats
    ? getXPForNextLevel(stats.current_xp, stats.level)
    : null;
  const earnedBadgeIds = new Set(userBadges?.map((ub) => ub.badges?.id));
  const unearnedBadges =
    allBadges?.filter((b) => !earnedBadgeIds.has(b.id)) || [];

  // Group badges by category (parity with v1).
  const badgesByCategory = (userBadges || []).reduce(
    (acc, ub) => {
      const category = ub.badges?.category || "other";
      if (!acc[category]) acc[category] = [];
      acc[category].push(ub.badges);
      return acc;
    },
    {} as Record<string, any[]>,
  );

  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-10">
      {/* Header */}
      <div className="mb-8 flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild aria-label="Go back">
          <Link to="/v2/community-hub">
            <ArrowLeft className="h-5 w-5" aria-hidden />
          </Link>
        </Button>
        <div>
          <div className="mb-1 flex items-center gap-2">
            <Star className="h-6 w-6 text-primary" aria-hidden />
            <h1 className="text-3xl font-semibold tracking-tight">
              My Progress
            </h1>
          </div>
          <p className="text-muted-foreground">
            Track your journey through Revven Community
          </p>
        </div>
      </div>

      {/* Main Stats Card */}
      <Card className="mb-8 overflow-hidden border-primary/20 bg-gradient-to-br from-primary/10 via-primary/5 to-transparent">
        <CardContent className="py-8">
          <div className="flex flex-col items-center justify-between gap-8 md:flex-row">
            <div className="flex flex-col items-center gap-6 sm:flex-row">
              <V2MemberRankBadge />
              <div className="text-center sm:text-left">
                <h2 className="mb-1 text-4xl font-bold">
                  Level {stats?.level || 1}
                </h2>
                <p className="text-xl text-muted-foreground">
                  {stats?.rank_name || "Novice"}
                </p>
              </div>
            </div>
            <V2StreakCounter />
          </div>

          <div className="mt-8 w-full max-w-md">
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                Progress to Level {(stats?.level || 1) + 1}
              </span>
              <span className="flex items-center gap-1 font-medium text-primary">
                <Zap className="h-3 w-3" aria-hidden />
                {(xpProgress?.current || 0).toLocaleString()} /{" "}
                {(xpProgress?.required || 100).toLocaleString()} XP
              </span>
            </div>
            <Progress
              value={xpProgress?.percentage || 0}
              className="h-3"
              aria-label={`XP progress to level ${(stats?.level || 1) + 1}`}
              aria-valuenow={Math.round(xpProgress?.percentage || 0)}
              aria-valuemin={0}
              aria-valuemax={100}
            />
          </div>
        </CardContent>
      </Card>

      {/* Stats Grid */}
      <div className="mb-8 grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="py-6 text-center">
            <Zap className="mx-auto mb-2 h-8 w-8 text-primary" aria-hidden />
            <p className="text-3xl font-bold">{stats?.total_xp || 0}</p>
            <p className="text-sm text-muted-foreground">Total XP Earned</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-6 text-center">
            <Trophy className="mx-auto mb-2 h-8 w-8 text-primary" aria-hidden />
            <p className="text-3xl font-bold">{stats?.badge_count || 0}</p>
            <p className="text-sm text-muted-foreground">Badges Earned</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-6 text-center">
            <Target className="mx-auto mb-2 h-8 w-8 text-primary" aria-hidden />
            <p className="text-3xl font-bold">{stats?.prompt_count || 0}</p>
            <p className="text-sm text-muted-foreground">Prompts Shared</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-6 text-center">
            <Flame className="mx-auto mb-2 h-8 w-8 text-primary" aria-hidden />
            <p className="text-3xl font-bold">{stats?.longest_streak || 0}</p>
            <p className="text-sm text-muted-foreground">Best Streak</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="badges">
        <TabsList className="mb-6 flex h-auto flex-wrap gap-1">
          <TabsTrigger value="badges">My Badges</TabsTrigger>
          <TabsTrigger value="locked">Locked Badges</TabsTrigger>
          <TabsTrigger value="history">XP History</TabsTrigger>
          <TabsTrigger value="levels">Level Guide</TabsTrigger>
        </TabsList>

        <TabsContent value="badges">
          {Object.entries(badgesByCategory).length > 0 ? (
            <div className="space-y-8">
              {Object.entries(badgesByCategory).map(([category, badges]) => (
                <div key={category}>
                  <h3 className="mb-4 text-lg font-medium capitalize">
                    {category}
                  </h3>
                  <div className="grid grid-cols-4 gap-4 sm:grid-cols-6 md:grid-cols-8">
                    {badges.map(
                      (badge) =>
                        badge && (
                          <V2BadgeCard
                            key={badge.id}
                            badge={badge}
                            earned
                          />
                        ),
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="py-12 text-center">
                <Trophy
                  className="mx-auto mb-4 h-12 w-12 text-muted-foreground"
                  aria-hidden
                />
                <h3 className="mb-2 text-lg font-medium">
                  No badges earned yet
                </h3>
                <p className="text-muted-foreground">
                  Complete challenges and activities to earn your first badge!
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="locked">
          <div className="grid grid-cols-4 gap-4 sm:grid-cols-6 md:grid-cols-8">
            {unearnedBadges.map((badge) => (
              <V2BadgeCard key={badge.id} badge={badge} earned={false} />
            ))}
          </div>
        </TabsContent>

        <TabsContent value="history">
          <Card>
            <CardContent className="py-4">
              {xpTransactions?.length ? (
                <ul className="space-y-3">
                  {xpTransactions.map((tx) => (
                    <li
                      key={tx.id}
                      className="flex items-center justify-between border-b border-border/50 py-2 last:border-0"
                    >
                      <div>
                        <p className="font-medium">
                          {tx.description || tx.source_type}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {new Date(tx.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-primary">
                          +{tx.amount} XP
                        </p>
                        {tx.multiplier > 1 && (
                          <p className="text-xs text-muted-foreground">
                            {tx.multiplier}x streak bonus
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-8 text-center text-muted-foreground">
                  No XP transactions yet
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="levels">
          <Card>
            <CardContent className="py-4">
              <div className="space-y-4">
                {XP_THRESHOLDS.map((threshold) => {
                  const isCurrentLevel = stats?.level === threshold.level;
                  const isCompleted = (stats?.level || 1) > threshold.level;

                  return (
                    <div
                      key={threshold.level}
                      className={cn(
                        "flex items-center gap-4 rounded-lg p-3",
                        isCurrentLevel &&
                          "border border-primary/20 bg-primary/10",
                      )}
                    >
                      <div
                        className={cn(
                          "flex h-12 w-12 items-center justify-center rounded-full font-bold",
                          isCompleted
                            ? "bg-primary/20 text-primary"
                            : isCurrentLevel
                              ? "bg-primary/20 text-primary"
                              : "bg-muted text-muted-foreground",
                        )}
                      >
                        {threshold.level}
                      </div>
                      <div className="flex-1">
                        <p className="font-medium">{threshold.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {threshold.xp.toLocaleString()} XP required
                        </p>
                      </div>
                      {isCompleted && (
                        <span className="text-sm text-primary">
                          ✓ Completed
                        </span>
                      )}
                      {isCurrentLevel && (
                        <span className="text-sm text-primary">Current</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </main>
  );
}
