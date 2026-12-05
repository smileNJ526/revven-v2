import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Crown, Trophy, Medal, TrendingUp } from "lucide-react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";

interface LeaderboardEntry {
  user_id: string;
  display_name: string;
  total_xp: number;
  rank: number;
}

export const PromptMasterLeaderboard = () => {
  const { data: leaderboard, isLoading } = useQuery({
    queryKey: ["community-leaderboard-sidebar"],
    queryFn: async () => {
      // Fetch top XP earners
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

      // Fetch profiles for these users
      const userIds = xpData.map(item => item.user_id);
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, display_name, email")
        .in("id", userIds);

      const profileMap = new Map(profiles?.map(p => [p.id, { display_name: p.display_name, email: p.email }]) || []);

      return xpData.map((item, index) => ({
        user_id: item.user_id,
        display_name: profileMap.get(item.user_id)?.display_name || 
                     profileMap.get(item.user_id)?.email?.split("@")[0] || "User",
        total_xp: item.total_xp_earned,
        rank: index + 1,
      }));
    },
  });

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1:
        return <Crown className="h-5 w-5 text-yellow-500" />;
      case 2:
        return <Trophy className="h-5 w-5 text-gray-400" />;
      case 3:
        return <Medal className="h-5 w-5 text-amber-600" />;
      default:
        return <span className="text-sm font-bold text-muted-foreground">#{rank}</span>;
    }
  };

  if (isLoading) {
    return (
      <Card className="glass-card border-primary/30 w-80">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-primary" />
            Top Contributors
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex justify-center py-4">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!leaderboard || leaderboard.length === 0) {
    return (
      <Card className="glass-card border-primary/30 w-80">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-primary" />
            Top Contributors
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground text-center py-4">
            No activity yet. Be the first!
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="glass-card border-primary/30 w-80">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-primary" />
          Top Contributors
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {leaderboard.map((entry) => (
          <div
            key={entry.user_id}
            className="flex items-center gap-3 p-2 rounded-sm hover:bg-accent/10 transition-colors"
          >
            <div className="flex-shrink-0 w-6 flex items-center justify-center">
              {getRankIcon(entry.rank)}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-sm truncate">
                {entry.display_name || "Anonymous"}
              </p>
              <p className="text-xs text-muted-foreground">
                {entry.total_xp.toLocaleString()} XP
              </p>
            </div>
          </div>
        ))}
        
        <Link to="/leaderboard" className="block mt-4">
          <Button variant="outline" className="w-full">
            View Full Leaderboard
          </Button>
        </Link>
      </CardContent>
    </Card>
  );
};
