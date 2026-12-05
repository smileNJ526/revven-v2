import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Crown, Trophy, Medal, TrendingUp, Flame, Star, Copy } from "lucide-react";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";

type LeaderboardType = "xp" | "streak" | "prompts" | "copies";

interface LeaderboardEntry {
  user_id: string;
  display_name: string;
  value: number;
  rank: number;
}

async function fetchProfilesForUsers(userIds: string[]) {
  if (userIds.length === 0) return new Map<string, { display_name?: string; email?: string }>();
  
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, display_name, email")
    .in("id", userIds);

  return new Map(profiles?.map(p => [p.id, { display_name: p.display_name, email: p.email }]) || []);
}

function useLeaderboard(type: LeaderboardType) {
  return useQuery({
    queryKey: ["leaderboard", type],
    queryFn: async (): Promise<LeaderboardEntry[]> => {
      let data: LeaderboardEntry[] = [];

      switch (type) {
        case "xp": {
          const { data: xpData, error } = await supabase
            .from("user_xp")
            .select("user_id, total_xp_earned")
            .order("total_xp_earned", { ascending: false })
            .limit(10);

          if (error) throw error;
          
          const userIds = xpData.map(item => item.user_id);
          const profileMap = await fetchProfilesForUsers(userIds);
          
          data = xpData.map((item, index) => ({
            user_id: item.user_id,
            display_name: profileMap.get(item.user_id)?.display_name || 
                         profileMap.get(item.user_id)?.email?.split("@")[0] || "User",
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
            .limit(10);

          if (error) throw error;
          
          const userIds = streakData.map(item => item.user_id);
          const profileMap = await fetchProfilesForUsers(userIds);
          
          data = streakData.map((item, index) => ({
            user_id: item.user_id,
            display_name: profileMap.get(item.user_id)?.display_name || 
                         profileMap.get(item.user_id)?.email?.split("@")[0] || "User",
            value: item.current_streak,
            rank: index + 1,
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
            .slice(0, 10);
          
          const userIds = sortedUsers.map(([userId]) => userId);
          const profileMap = await fetchProfilesForUsers(userIds);

          data = sortedUsers.map(([userId, count], index) => ({
            user_id: userId,
            display_name: profileMap.get(userId)?.display_name || profileMap.get(userId)?.email?.split("@")[0] || "User",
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
            totals[item.user_id] = (totals[item.user_id] || 0) + (item.copy_count || 0);
          });

          const sortedUsers = Object.entries(totals)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 10);
          
          const userIds = sortedUsers.map(([userId]) => userId);
          const profileMap = await fetchProfilesForUsers(userIds);

          data = sortedUsers.map(([userId, total], index) => ({
            user_id: userId,
            display_name: profileMap.get(userId)?.display_name || profileMap.get(userId)?.email?.split("@")[0] || "User",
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

function getRankIcon(rank: number) {
  switch (rank) {
    case 1:
      return <Crown className="h-5 w-5 text-amber-400" />;
    case 2:
      return <Trophy className="h-5 w-5 text-zinc-400" />;
    case 3:
      return <Medal className="h-5 w-5 text-amber-600" />;
    default:
      return <span className="text-sm font-bold text-muted-foreground">#{rank}</span>;
  }
}

function getValueLabel(type: LeaderboardType, value: number): string {
  switch (type) {
    case "xp":
      return `${value.toLocaleString()} XP`;
    case "streak":
      return `${value} days`;
    case "prompts":
      return `${value} prompts`;
    case "copies":
      return `${value} copies`;
  }
}

function LeaderboardList({ type }: { type: LeaderboardType }) {
  const { data, isLoading } = useLeaderboard(type);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {data?.map((entry) => (
        <div
          key={entry.user_id}
          className={cn(
            "flex items-center gap-3 p-3 rounded-lg transition-colors",
            entry.rank <= 3 ? "bg-gradient-to-r from-amber-500/10 to-transparent" : "bg-muted/50 hover:bg-muted"
          )}
        >
          <div className="w-8 flex justify-center">{getRankIcon(entry.rank)}</div>
          <Avatar className="h-8 w-8">
            <AvatarFallback className="text-xs">
              {entry.display_name.slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <span className="flex-1 font-medium truncate">{entry.display_name}</span>
          <span className="text-sm text-muted-foreground">{getValueLabel(type, entry.value)}</span>
        </div>
      ))}
      {(!data || data.length === 0) && (
        <p className="text-center text-muted-foreground py-8">No data yet. Start climbing!</p>
      )}
    </div>
  );
}

export function CommunityLeaderboard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          🏆 Leaderboards
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="xp">
          <TabsList className="grid w-full grid-cols-4 mb-4">
            <TabsTrigger value="xp" className="text-xs sm:text-sm">
              <TrendingUp className="h-4 w-4 mr-1 hidden sm:inline" />
              XP
            </TabsTrigger>
            <TabsTrigger value="streak" className="text-xs sm:text-sm">
              <Flame className="h-4 w-4 mr-1 hidden sm:inline" />
              Streaks
            </TabsTrigger>
            <TabsTrigger value="prompts" className="text-xs sm:text-sm">
              <Star className="h-4 w-4 mr-1 hidden sm:inline" />
              Prompts
            </TabsTrigger>
            <TabsTrigger value="copies" className="text-xs sm:text-sm">
              <Copy className="h-4 w-4 mr-1 hidden sm:inline" />
              Copies
            </TabsTrigger>
          </TabsList>

          <TabsContent value="xp">
            <LeaderboardList type="xp" />
          </TabsContent>
          <TabsContent value="streak">
            <LeaderboardList type="streak" />
          </TabsContent>
          <TabsContent value="prompts">
            <LeaderboardList type="prompts" />
          </TabsContent>
          <TabsContent value="copies">
            <LeaderboardList type="copies" />
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
