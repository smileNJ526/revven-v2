import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { Crown, Trophy, Medal, TrendingUp } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { V2Spinner } from "@/components/v2/states/V2States";

/**
 * v2 port of src/components/PromptMasterLeaderboard.tsx.
 * Strict data parity: same queryKey ["community-leaderboard-sidebar"], same
 * user_xp query (order total_xp_earned desc, limit 5) + separate profiles
 * fetch, same display-name fallback (display_name -> email prefix -> "User").
 * Restyled with shadcn primitives + v2 tokens only (no glass-card / raw colors);
 * "View Full Leaderboard" points to /v2/leaderboard.
 */

interface LeaderboardEntry {
  user_id: string;
  display_name: string;
  total_xp: number;
  rank: number;
}

function getRankIcon(rank: number) {
  switch (rank) {
    case 1:
      return <Crown className="h-5 w-5 text-primary" aria-hidden />;
    case 2:
      return <Trophy className="h-5 w-5 text-muted-foreground" aria-hidden />;
    case 3:
      return <Medal className="h-5 w-5 text-accent-foreground" aria-hidden />;
    default:
      return (
        <span className="text-sm font-bold text-muted-foreground">#{rank}</span>
      );
  }
}

export function V2ShowcaseLeaderboard() {
  const { data: leaderboard, isLoading } = useQuery({
    queryKey: ["community-leaderboard-sidebar"],
    queryFn: async (): Promise<LeaderboardEntry[]> => {
      const { data: xpData, error } = await supabase
        .from("user_xp")
        .select("user_id, total_xp_earned")
        .order("total_xp_earned", { ascending: false })
        .limit(5);

      if (error) {
        console.error("Leaderboard error:", error);
        throw error;
      }

      if (!xpData || xpData.length === 0) return [];

      const userIds = xpData.map((item) => item.user_id);
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, display_name, email")
        .in("id", userIds);

      const profileMap = new Map(
        profiles?.map((p) => [
          p.id,
          { display_name: p.display_name, email: p.email },
        ]) || [],
      );

      return xpData.map((item, index) => ({
        user_id: item.user_id,
        display_name:
          profileMap.get(item.user_id)?.display_name ||
          profileMap.get(item.user_id)?.email?.split("@")[0] ||
          "User",
        total_xp: item.total_xp_earned,
        rank: index + 1,
      }));
    },
  });

  return (
    <Card className="w-80">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <TrendingUp className="h-5 w-5 text-primary" aria-hidden />
          Top Contributors
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <div className="flex justify-center py-4">
            <V2Spinner />
          </div>
        ) : !leaderboard || leaderboard.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">
            No activity yet. Be the first!
          </p>
        ) : (
          <>
            <ol className="space-y-3" aria-label="Top contributors">
              {leaderboard.map((entry) => (
                <li
                  key={entry.user_id}
                  className="flex items-center gap-3 rounded-sm p-2 transition-colors hover:bg-accent/50"
                >
                  <div className="flex w-6 shrink-0 items-center justify-center">
                    {getRankIcon(entry.rank)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/v2/members/${entry.user_id}`}
                      className="truncate text-sm font-medium hover:underline"
                    >
                      {entry.display_name || "Anonymous"}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {entry.total_xp.toLocaleString()} XP
                    </p>
                  </div>
                </li>
              ))}
            </ol>

            <Button variant="outline" className="mt-4 w-full" asChild>
              <Link to="/v2/leaderboard">View Full Leaderboard</Link>
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
