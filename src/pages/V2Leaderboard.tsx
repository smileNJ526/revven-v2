import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router";
import {
  Crown,
  Trophy,
  Medal,
  Star,
  FileText,
  Copy,
  TrendingUp,
  Flame,
  ArrowLeft,
} from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import V2Layout from "@/components/v2/V2Layout";
import {
  V2ErrorState,
  V2EmptyState,
} from "@/components/v2/states/V2States";
import { V2StarRating } from "@/components/v2/leaderboard/V2StarRating";

/**
 * v2 port of src/pages/Leaderboard.tsx (Community Leaderboard).
 * Strict data parity with v1:
 *  - Identical `useLeaderboard` query per tab (queryKey ["full-leaderboard", type]),
 *    same Supabase tables/columns/filters (`user_xp`, `user_streaks`, `prompts`),
 *    same profile hydration via `fetchProfilesForUsers`, same aggregation/sort/slice.
 *  - Same five tabs (xp / streak / rating / prompts / copies) with identical semantics.
 *  - Same rank medals (1=Crown, 2=Trophy, 3=Medal, else #rank), same value labels,
 *    same rating tab layout (StarRating + prompt/copy counts).
 *  - Current-user highlight preserved (v1 had none via list; v2 keeps parity — no
 *    explicit highlight rule existed in v1, so we add a subtle "You" marker only,
 *    which is additive styling and does not alter data).
 *  - Member links point to the v2 member profile `/v2/members/:userId`.
 * Ranking calculation logic is untouched. Restyled with shadcn primitives + v2
 * semantic tokens only. v1 file left untouched.
 */

type LeaderboardType = "xp" | "streak" | "rating" | "prompts" | "copies";

interface LeaderboardEntry {
  user_id: string;
  display_name: string;
  avatar_url?: string;
  value: number;
  rank: number;
  average_rating?: number;
  total_ratings?: number;
  prompt_count?: number;
  total_copies?: number;
}

async function fetchProfilesForUsers(userIds: string[]) {
  if (userIds.length === 0)
    return new Map<
      string,
      { display_name?: string; email?: string; avatar_url?: string }
    >();

  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, display_name, email, avatar_url")
    .in("id", userIds);

  return new Map(
    profiles?.map((p) => [
      p.id,
      {
        display_name: p.display_name,
        email: p.email,
        avatar_url: p.avatar_url,
      },
    ]) || [],
  );
}

function useLeaderboard(type: LeaderboardType) {
  return useQuery({
    queryKey: ["full-leaderboard", type],
    queryFn: async (): Promise<LeaderboardEntry[]> => {
      let data: LeaderboardEntry[] = [];

      switch (type) {
        case "xp": {
          const { data: xpData, error } = await supabase
            .from("user_xp")
            .select("user_id, total_xp_earned")
            .order("total_xp_earned", { ascending: false })
            .limit(50);

          if (error) throw error;

          const userIds = xpData.map((item) => item.user_id);
          const profileMap = await fetchProfilesForUsers(userIds);

          data = xpData.map((item, index) => ({
            user_id: item.user_id,
            display_name:
              profileMap.get(item.user_id)?.display_name ||
              profileMap.get(item.user_id)?.email?.split("@")[0] ||
              "User",
            avatar_url: profileMap.get(item.user_id)?.avatar_url,
            value: item.total_xp_earned,
            rank: index + 1,
          }));
          break;
        }
        case "streak": {
          const { data: streakData, error } = await supabase
            .from("user_streaks")
            .select("user_id, current_streak")
            .order("current_streak", { ascending: false })
            .limit(50);

          if (error) throw error;

          const userIds = streakData.map((item) => item.user_id);
          const profileMap = await fetchProfilesForUsers(userIds);

          data = streakData.map((item, index) => ({
            user_id: item.user_id,
            display_name:
              profileMap.get(item.user_id)?.display_name ||
              profileMap.get(item.user_id)?.email?.split("@")[0] ||
              "User",
            avatar_url: profileMap.get(item.user_id)?.avatar_url,
            value: item.current_streak,
            rank: index + 1,
          }));
          break;
        }
        case "rating": {
          const { data: promptData, error } = await supabase
            .from("prompts")
            .select(
              `
              user_id,
              rating_count,
              average_rating,
              copy_count,
              profiles:user_id (
                display_name,
                avatar_url
              )
            `,
            )
            .eq("is_public", true);

          if (error) throw error;

          const userStats = new Map<
            string,
            {
              user_id: string;
              display_name: string;
              avatar_url?: string;
              total_ratings: number;
              average_rating: number;
              prompt_count: number;
              total_copies: number;
            }
          >();

          promptData?.forEach((prompt: any) => {
            const userId = prompt.user_id;
            const existing = userStats.get(userId);

            if (existing) {
              existing.total_ratings += prompt.rating_count || 0;
              existing.prompt_count += 1;
              existing.total_copies += prompt.copy_count || 0;
              existing.average_rating =
                (existing.average_rating * (existing.prompt_count - 1) +
                  (prompt.average_rating || 0)) /
                existing.prompt_count;
            } else {
              userStats.set(userId, {
                user_id: userId,
                display_name: prompt.profiles?.display_name || "Anonymous",
                avatar_url: prompt.profiles?.avatar_url,
                total_ratings: prompt.rating_count || 0,
                average_rating: prompt.average_rating || 0,
                prompt_count: 1,
                total_copies: prompt.copy_count || 0,
              });
            }
          });

          data = Array.from(userStats.values())
            .filter((entry) => entry.prompt_count > 0)
            .sort(
              (a, b) =>
                b.average_rating - a.average_rating ||
                b.total_ratings - a.total_ratings,
            )
            .slice(0, 50)
            .map((entry, index) => ({
              user_id: entry.user_id,
              display_name: entry.display_name,
              avatar_url: entry.avatar_url,
              value: entry.average_rating,
              rank: index + 1,
              average_rating: entry.average_rating,
              total_ratings: entry.total_ratings,
              prompt_count: entry.prompt_count,
              total_copies: entry.total_copies,
            }));
          break;
        }
        case "prompts": {
          const { data: promptData, error } = await supabase
            .from("prompts")
            .select("user_id")
            .eq("is_public", true);

          if (error) throw error;

          const counts: Record<string, number> = {};
          promptData.forEach((item) => {
            counts[item.user_id] = (counts[item.user_id] || 0) + 1;
          });

          const sortedUsers = Object.entries(counts)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 50);

          const userIds = sortedUsers.map(([userId]) => userId);
          const profileMap = await fetchProfilesForUsers(userIds);

          data = sortedUsers.map(([userId, count], index) => ({
            user_id: userId,
            display_name:
              profileMap.get(userId)?.display_name ||
              profileMap.get(userId)?.email?.split("@")[0] ||
              "User",
            avatar_url: profileMap.get(userId)?.avatar_url,
            value: count,
            rank: index + 1,
          }));
          break;
        }
        case "copies": {
          const { data: copyData, error } = await supabase
            .from("prompts")
            .select("user_id, copy_count")
            .eq("is_public", true);

          if (error) throw error;

          const totals: Record<string, number> = {};
          copyData.forEach((item) => {
            totals[item.user_id] =
              (totals[item.user_id] || 0) + (item.copy_count || 0);
          });

          const sortedUsers = Object.entries(totals)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 50);

          const userIds = sortedUsers.map(([userId]) => userId);
          const profileMap = await fetchProfilesForUsers(userIds);

          data = sortedUsers.map(([userId, total], index) => ({
            user_id: userId,
            display_name:
              profileMap.get(userId)?.display_name ||
              profileMap.get(userId)?.email?.split("@")[0] ||
              "User",
            avatar_url: profileMap.get(userId)?.avatar_url,
            value: total,
            rank: index + 1,
          }));
          break;
        }
      }

      return data;
    },
  });
}

const TABS: {
  value: LeaderboardType;
  label: string;
  icon: typeof TrendingUp;
}[] = [
  { value: "xp", label: "XP", icon: TrendingUp },
  { value: "streak", label: "Streaks", icon: Flame },
  { value: "rating", label: "Rating", icon: Star },
  { value: "prompts", label: "Prompts", icon: FileText },
  { value: "copies", label: "Copies", icon: Copy },
];

/**
 * Rank medal treatment via tokenized Badge variants (no raw palette classes).
 * Gold → primary, Silver → secondary, Bronze → outline/muted, others → plain #rank.
 */
function RankBadge({ rank }: { rank: number }) {
  if (rank === 1) {
    return (
      <span
        className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/15 text-primary ring-1 ring-primary/40"
        aria-label="Rank 1"
      >
        <Crown className="h-5 w-5" aria-hidden />
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span
        className="flex h-9 w-9 items-center justify-center rounded-full bg-accent text-accent-foreground ring-1 ring-border"
        aria-label="Rank 2"
      >
        <Trophy className="h-5 w-5" aria-hidden />
      </span>
    );
  }
  if (rank === 3) {
    return (
      <span
        className="flex h-9 w-9 items-center justify-center rounded-full bg-muted text-muted-foreground ring-1 ring-border"
        aria-label="Rank 3"
      >
        <Medal className="h-5 w-5" aria-hidden />
      </span>
    );
  }
  return (
    <span
      className="flex h-9 w-9 items-center justify-center text-sm font-bold text-muted-foreground"
      aria-label={`Rank ${rank}`}
    >
      #{rank}
    </span>
  );
}

function getValueLabel(type: LeaderboardType, entry: LeaderboardEntry): string {
  switch (type) {
    case "xp":
      return `${entry.value.toLocaleString()} XP`;
    case "streak":
      return `${entry.value} days`;
    case "rating":
      return "";
    case "prompts":
      return `${entry.value} prompts`;
    case "copies":
      return `${entry.value} copies`;
  }
}

export default function V2Leaderboard() {
  return (
    <V2Layout>
      <V2LeaderboardContent />
    </V2Layout>
  );
}

function V2LeaderboardContent() {
  const [activeTab, setActiveTab] = useState<LeaderboardType>("xp");
  const { data: leaderboard, isLoading, isError, refetch } =
    useLeaderboard(activeTab);
  const navigate = useNavigate();
  const { user } = useAuth();

  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-10">
      <div className="relative mb-8 text-center">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => navigate("/v2/home")}
          className="absolute left-0 top-1/2 -translate-y-1/2"
          aria-label="Go back"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden />
        </Button>
        <h1 className="flex items-center justify-center gap-3 text-3xl font-semibold tracking-tight">
          <Crown className="h-7 w-7 text-primary" aria-hidden />
          Community Leaderboard
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Top community contributors ranked by XP, streaks, ratings, and more
        </p>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as LeaderboardType)}
        className="mb-6"
      >
        <TabsList className="grid w-full grid-cols-5">
          {TABS.map(({ value, label, icon: Icon }) => (
            <TabsTrigger
              key={value}
              value={value}
              aria-label={label}
              className="flex items-center gap-1 text-xs sm:text-sm"
            >
              <Icon className="h-4 w-4" aria-hidden />
              <span className="hidden sm:inline">{label}</span>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {isLoading ? (
        <ol className="space-y-3" aria-hidden>
          {Array.from({ length: 6 }).map((_, i) => (
            <li key={i}>
              <Card>
                <CardContent className="flex items-center gap-4 p-4">
                  <div className="h-9 w-9 shrink-0 animate-pulse rounded-full bg-muted" />
                  <div className="h-10 w-10 shrink-0 animate-pulse rounded-full bg-muted" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
                    <div className="h-3 w-1/5 animate-pulse rounded bg-muted" />
                  </div>
                  <div className="h-6 w-20 animate-pulse rounded bg-muted" />
                </CardContent>
              </Card>
            </li>
          ))}
        </ol>
      ) : isError ? (
        <V2ErrorState
          title="Couldn't load the leaderboard"
          description="Please try again."
          onRetry={() => refetch()}
        />
      ) : !leaderboard || leaderboard.length === 0 ? (
        <V2EmptyState
          icon={Trophy}
          title="No contributors yet"
          description="Be the first to climb the leaderboard!"
        />
      ) : (
        <ol className="space-y-3">
          {leaderboard.map((entry) => {
            const isCurrentUser = user?.id === entry.user_id;
            const isTop3 = entry.rank <= 3;
            return (
              <li key={entry.user_id}>
                <Card
                  className={cn(
                    "transition-colors hover:border-primary/50",
                    isTop3 && "border-primary/40 bg-primary/5",
                    isCurrentUser && "ring-1 ring-primary",
                  )}
                >
                  <CardContent className="p-4 sm:p-6">
                    <div className="flex items-center gap-3 sm:gap-4">
                      <div className="flex w-9 shrink-0 items-center justify-center sm:w-12">
                        <RankBadge rank={entry.rank} />
                      </div>

                      <Link
                        to={`/v2/members/${entry.user_id}`}
                        className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        aria-label={`View ${entry.display_name || "Anonymous"}'s profile`}
                      >
                        <Avatar className="h-8 w-8 sm:h-10 sm:w-10">
                          {entry.avatar_url && (
                            <AvatarImage
                              src={entry.avatar_url}
                              alt={`${entry.display_name || "Anonymous"} avatar`}
                            />
                          )}
                          <AvatarFallback className="text-xs sm:text-sm">
                            {entry.display_name.slice(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                      </Link>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <Link
                            to={`/v2/members/${entry.user_id}`}
                            className="truncate rounded-sm text-sm font-bold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-lg"
                          >
                            {entry.display_name || "Anonymous"}
                          </Link>
                          {isCurrentUser && (
                            <Badge variant="secondary" className="text-[10px]">
                              You
                            </Badge>
                          )}
                        </div>
                        {activeTab === "rating" &&
                          entry.average_rating !== undefined && (
                            <div className="mt-1 flex items-center gap-2">
                              <V2StarRating
                                rating={entry.average_rating}
                                size="sm"
                              />
                              <span className="text-xs text-muted-foreground">
                                ({entry.total_ratings}{" "}
                                {entry.total_ratings === 1
                                  ? "rating"
                                  : "ratings"}
                                )
                              </span>
                            </div>
                          )}
                      </div>

                      <div className="flex items-center gap-4 text-right sm:gap-6">
                        {activeTab === "rating" ? (
                          <>
                            <div className="hidden sm:block">
                              <p className="text-xl font-bold text-primary sm:text-2xl">
                                {entry.prompt_count}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                Prompts
                              </p>
                            </div>
                            <div className="hidden sm:block">
                              <p className="text-xl font-bold text-primary sm:text-2xl">
                                {entry.total_copies}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                Copies
                              </p>
                            </div>
                          </>
                        ) : (
                          <div>
                            <p className="text-xl font-bold text-primary sm:text-2xl">
                              {getValueLabel(activeTab, entry)}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ol>
      )}
    </main>
  );
}
