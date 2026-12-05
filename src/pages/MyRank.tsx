import { useCommunityStats, getXPForNextLevel, XP_THRESHOLDS } from "@/hooks/useCommunityStats";
import { useUserBadges, useAllBadges } from "@/hooks/useCommunityStats";
import { UserRankBadge } from "@/components/community/UserRankBadge";
import { StreakCounter } from "@/components/community/StreakCounter";
import { XPProgressBar } from "@/components/community/XPProgressBar";
import { BadgeCard } from "@/components/community/BadgeCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, ArrowLeft, Trophy, Zap, Target, Star } from "lucide-react";
import { Link } from "react-router";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";

export default function MyRank() {
  const { user } = useAuth();
  const { data: stats, isLoading: statsLoading } = useCommunityStats();
  const { data: userBadges, isLoading: badgesLoading } = useUserBadges();
  const { data: allBadges } = useAllBadges();

  // Fetch XP transactions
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
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const xpProgress = stats ? getXPForNextLevel(stats.current_xp, stats.level) : null;
  const earnedBadgeIds = new Set(userBadges?.map((ub) => ub.badges?.id));
  const unearnedBadges = allBadges?.filter((b) => !earnedBadgeIds.has(b.id)) || [];

  // Group badges by category
  const badgesByCategory = (userBadges || []).reduce((acc, ub) => {
    const category = ub.badges?.category || "other";
    if (!acc[category]) acc[category] = [];
    acc[category].push(ub.badges);
    return acc;
  }, {} as Record<string, any[]>);

  return (
    <div className="container mx-auto py-8 px-4 max-w-5xl">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <Link to="/community-hub">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Star className="h-6 w-6 text-primary" />
            <h1 className="text-3xl font-bold">My Progress</h1>
          </div>
          <p className="text-muted-foreground">
            Track your journey through Revven Community
          </p>
        </div>
      </div>

      {/* Main Stats Card */}
      <Card className="mb-8 bg-gradient-to-br from-primary/10 via-primary/5 to-transparent border-primary/20">
        <CardContent className="py-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="flex items-center gap-6">
              <UserRankBadge size="lg" />
              <div>
                <h2 className="text-4xl font-bold mb-1">Level {stats?.level || 1}</h2>
                <p className="text-xl text-muted-foreground">{stats?.rank_name || "Novice"}</p>
              </div>
            </div>
            <StreakCounter />
          </div>
          
          <div className="mt-8">
            <XPProgressBar 
              current={xpProgress?.current || 0} 
              required={xpProgress?.required || 100} 
              percentage={xpProgress?.percentage || 0}
              level={stats?.level || 1}
              showLabel
            />
          </div>
        </CardContent>
      </Card>

      {/* Stats Grid */}
      <div className="grid md:grid-cols-4 gap-4 mb-8">
        <Card>
          <CardContent className="py-6 text-center">
            <Zap className="h-8 w-8 mx-auto mb-2 text-yellow-500" />
            <p className="text-3xl font-bold">{stats?.total_xp || 0}</p>
            <p className="text-sm text-muted-foreground">Total XP Earned</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-6 text-center">
            <Trophy className="h-8 w-8 mx-auto mb-2 text-amber-500" />
            <p className="text-3xl font-bold">{stats?.badge_count || 0}</p>
            <p className="text-sm text-muted-foreground">Badges Earned</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-6 text-center">
            <Target className="h-8 w-8 mx-auto mb-2 text-green-500" />
            <p className="text-3xl font-bold">{stats?.prompt_count || 0}</p>
            <p className="text-sm text-muted-foreground">Prompts Shared</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-6 text-center">
            <Star className="h-8 w-8 mx-auto mb-2 text-purple-500" />
            <p className="text-3xl font-bold">{stats?.longest_streak || 0}</p>
            <p className="text-sm text-muted-foreground">Best Streak</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="badges">
        <TabsList className="mb-6">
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
                  <h3 className="text-lg font-medium capitalize mb-4">{category}</h3>
                  <div className="grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {badges.map((badge) => badge && (
                      <BadgeCard key={badge.id} badge={badge} earned />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="py-12 text-center">
                <Trophy className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium mb-2">No badges earned yet</h3>
                <p className="text-muted-foreground">
                  Complete challenges and activities to earn your first badge!
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="locked">
          <div className="grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {unearnedBadges.map((badge) => (
              <BadgeCard key={badge.id} badge={badge} earned={false} />
            ))}
          </div>
        </TabsContent>

        <TabsContent value="history">
          <Card>
            <CardContent className="py-4">
              {xpTransactions?.length ? (
                <div className="space-y-3">
                  {xpTransactions.map((tx) => (
                    <div key={tx.id} className="flex items-center justify-between py-2 border-b border-border/50 last:border-0">
                      <div>
                        <p className="font-medium">{tx.description || tx.source_type}</p>
                        <p className="text-sm text-muted-foreground">
                          {new Date(tx.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-green-500">+{tx.amount} XP</p>
                        {tx.multiplier > 1 && (
                          <p className="text-xs text-muted-foreground">
                            {tx.multiplier}x streak bonus
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-center text-muted-foreground py-8">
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
                {XP_THRESHOLDS.map((threshold, index) => {
                  const isCurrentLevel = stats?.level === threshold.level;
                  const isCompleted = (stats?.level || 1) > threshold.level;
                  
                  return (
                    <div 
                      key={threshold.level}
                      className={`flex items-center gap-4 p-3 rounded-lg ${
                        isCurrentLevel ? "bg-primary/10 border border-primary/20" : ""
                      }`}
                    >
                      <div className={`w-12 h-12 rounded-full flex items-center justify-center font-bold ${
                        isCompleted ? "bg-green-500/20 text-green-500" :
                        isCurrentLevel ? "bg-primary/20 text-primary" :
                        "bg-muted text-muted-foreground"
                      }`}>
                        {threshold.level}
                      </div>
                      <div className="flex-1">
                        <p className="font-medium">{threshold.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {threshold.xp.toLocaleString()} XP required
                        </p>
                      </div>
                      {isCompleted && (
                        <span className="text-green-500 text-sm">✓ Completed</span>
                      )}
                      {isCurrentLevel && (
                        <span className="text-primary text-sm">Current</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
