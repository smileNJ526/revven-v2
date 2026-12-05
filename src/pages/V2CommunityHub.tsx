import { Link } from "react-router";
import {
  Users,
  MessageSquare,
  Trophy,
  Target,
  Sparkles,
  Share2,
} from "lucide-react";

import { useAuth } from "@/contexts/AuthContext";
import {
  useCommunityStats,
  XP_THRESHOLDS,
  getXPForNextLevel,
} from "@/hooks/useCommunityStats";
import { V2MemberRankBadge } from "@/components/v2/members/V2MemberRankBadge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import V2Layout from "@/components/v2/V2Layout";
import { V2LoadingState } from "@/components/v2/states/V2States";
import { V2CommunityTabs } from "@/components/v2/community/V2CommunityTabs";

/**
 * v2 port of src/pages/CommunityHub.tsx (Sidebar > Community > "Hub";
 * v1 route "/community-hub" -> CommunityHub).
 *
 * Strict data parity with v1:
 *  - useCommunityStats(user?.id) drives the hero banner, XP-to-next-level card
 *    and the "Your Stats" grid (same queryKey ["community-stats", userId],
 *    same RPC get_user_community_stats, same fields/fallbacks). isLoading is the
 *    only loading signal in v1 (a single spinner per block) -> V2LoadingState.
 *  - getRankName falls back through XP_THRESHOLDS exactly like v1.
 *  - XP progress card only renders when stats && stats.level < 10, using
 *    getXPForNextLevel(stats.current_xp, stats.level) — identical math to v1.
 *  - V2MemberRankBadge (tokenized v2 port of UserRankBadge) shows the rank.
 *
 * Link mapping — every hub entry points to its v2 equivalent:
 *  - Showcase   /community-showcase -> /v2/showcase
 *  - Forums     /forums            -> /v2/forums
 *  - Feed       /feed              -> /v2/feed
 *  - Challenges /challenges        -> /v2/challenges
 *  - Badges     /badges            -> /v2/badges
 *  - My Progress /my-rank          -> /v2/my-progress
 *
 * Restyled with shadcn primitives + v2 semantic tokens only (no raw colors, no
 * gradients keyed to raw palette values — the v1 amber/orange/blue accents are
 * mapped onto primitive tokens). v1 files untouched.
 */

const NAV_ITEMS = [
  { title: "Showcase", icon: Share2, url: "/v2/showcase", primary: true },
  { title: "Forums", icon: MessageSquare, url: "/v2/forums" },
  { title: "Feed", icon: Users, url: "/v2/feed" },
  { title: "Challenges", icon: Target, url: "/v2/challenges" },
  { title: "Badges", icon: Trophy, url: "/v2/badges" },
  { title: "My Progress", icon: Sparkles, url: "/v2/my-progress" },
] as const;

const EARN_XP = [
  {
    icon: Share2,
    title: "Share a Prompt",
    detail: "+50 XP per share",
  },
  {
    icon: Trophy,
    title: "Get Rated",
    detail: "+10 XP per rating received",
  },
  {
    icon: MessageSquare,
    title: "Comment on Prompts",
    detail: "+5 XP per comment",
  },
] as const;

export default function V2CommunityHub() {
  return (
    <V2Layout>
      <V2CommunityHubContent />
    </V2Layout>
  );
}

function V2CommunityHubContent() {
  const { user } = useAuth();
  const { data: stats, isLoading } = useCommunityStats(user?.id);

  const getRankName = (level: number) => {
    const threshold = XP_THRESHOLDS.find((t) => t.level === level);
    return threshold?.name || "Novice";
  };

  const nextLevel = stats
    ? getXPForNextLevel(stats.current_xp, stats.level)
    : null;

  return (
    <main className="mx-auto w-full max-w-7xl px-6 py-10">
      <V2CommunityTabs />
      {/* Hero Section */}
      <div className="mb-8">
        <div className="mb-2 flex items-center gap-2">
          <Sparkles className="h-6 w-6 text-primary" aria-hidden />
          <h1 className="text-3xl font-bold tracking-tight">
            Revven Community{" "}
            <span className="text-lg font-normal text-muted-foreground">
              (Beta)
            </span>
          </h1>
        </div>
        <p className="text-muted-foreground">
          Level up, earn badges, compete on leaderboards, and connect with
          fellow creators
        </p>
      </div>

      {/* Quick Stats Banner */}
      <Card className="mb-8 border-primary/20 bg-primary/5">
        <CardContent className="py-6">
          {isLoading ? (
            <V2LoadingState message="Loading your stats…" />
          ) : (
            <dl className="grid grid-cols-2 gap-4 text-center md:grid-cols-4">
              <div className="rounded-lg bg-muted/50 p-3">
                <dd className="text-2xl font-bold">Lv. {stats?.level || 1}</dd>
                <dt className="text-xs text-muted-foreground">
                  {stats?.rank_name || getRankName(stats?.level || 1)}
                </dt>
              </div>
              <div className="rounded-lg bg-muted/50 p-3">
                <dd className="text-2xl font-bold">{stats?.total_xp || 0}</dd>
                <dt className="text-xs text-muted-foreground">XP</dt>
              </div>
              <div className="rounded-lg bg-muted/50 p-3">
                <dd className="text-2xl font-bold">
                  {stats?.current_streak || 0}
                </dd>
                <dt className="text-xs text-muted-foreground">Day Streak</dt>
              </div>
              <div className="rounded-lg bg-muted/50 p-3">
                <dd className="text-2xl font-bold">
                  {stats?.badge_count || 0}
                </dd>
                <dt className="text-xs text-muted-foreground">Badges</dt>
              </div>
            </dl>
          )}
        </CardContent>
      </Card>

      {/* XP Progress to Next Level */}
      {stats && stats.level < 10 && nextLevel && (
        <Card className="mb-8 border-primary/20">
          <CardContent className="py-4">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <V2MemberRankBadge userId={user?.id} />
                <span className="text-sm text-muted-foreground">
                  {nextLevel.required - nextLevel.current} XP to next level
                </span>
              </div>
            </div>
            <Progress value={nextLevel.percentage} className="h-2" />
          </CardContent>
        </Card>
      )}

      {/* Quick Navigation */}
      <nav aria-label="Community sections" className="mb-8">
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-6">
          {NAV_ITEMS.map((item) => (
            <li key={item.title}>
              <Link
                to={item.url}
                className={cn(
                  "flex h-20 w-full flex-col items-center justify-center gap-2 rounded-md border bg-background text-sm font-medium transition-colors",
                  "hover:bg-accent hover:text-accent-foreground",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                  item.primary
                    ? "border-primary/50 hover:bg-primary/10 hover:text-foreground"
                    : "border-border",
                )}
              >
                <item.icon
                  className={cn(
                    "h-5 w-5",
                    item.primary && "text-primary",
                  )}
                  aria-hidden
                />
                <span>{item.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {/* Earn XP Card */}
      <Card className="mb-8 border-primary/20 bg-primary/5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Sparkles className="h-5 w-5 text-primary" aria-hidden />
            Earn XP &amp; Badges
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="grid grid-cols-1 gap-4 text-sm md:grid-cols-3">
            {EARN_XP.map((entry) => (
              <li
                key={entry.title}
                className="flex items-start gap-3 rounded-lg bg-muted/50 p-3"
              >
                <entry.icon
                  className="mt-0.5 h-5 w-5 text-primary"
                  aria-hidden
                />
                <div>
                  <p className="font-medium">{entry.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {entry.detail}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {/* Your Stats */}
      <Card>
        <CardHeader>
          <CardTitle>Your Stats</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <V2LoadingState message="Loading your stats…" />
          ) : (
            <dl className="grid grid-cols-2 gap-4 text-center md:grid-cols-4">
              <div className="rounded-lg bg-muted p-3">
                <dd className="text-2xl font-bold">
                  {stats?.badge_count || 0}
                </dd>
                <dt className="text-xs text-muted-foreground">Badges</dt>
              </div>
              <div className="rounded-lg bg-muted p-3">
                <dd className="text-2xl font-bold">
                  {stats?.prompt_count || 0}
                </dd>
                <dt className="text-xs text-muted-foreground">Prompts</dt>
              </div>
              <div className="rounded-lg bg-muted p-3">
                <dd className="text-2xl font-bold">
                  {stats?.follower_count || 0}
                </dd>
                <dt className="text-xs text-muted-foreground">Followers</dt>
              </div>
              <div className="rounded-lg bg-muted p-3">
                <dd className="text-2xl font-bold">
                  {stats?.following_count || 0}
                </dd>
                <dt className="text-xs text-muted-foreground">Following</dt>
              </div>
            </dl>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
