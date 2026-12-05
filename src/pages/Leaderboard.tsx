import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Crown, Trophy, Medal, Star, FileText, Copy, TrendingUp, Flame, ArrowLeft } from "lucide-react";
import { StarRating } from "@/components/StarRating";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

type LeaderboardType = "xp" | "streak" | "rating" | "prompts" | "copies";

interface LeaderboardEntry {
  user_id: string;
  display_name: string;
  avatar_url?: string;
  value: number;
  rank: number;
  // Additional fields for rating tab
  average_rating?: number;
  total_ratings?: number;
  prompt_count?: number;
  total_copies?: number;
}

async function fetchProfilesForUsers(userIds: string[]) {
  if (userIds.length === 0) return new Map<string, { display_name?: string; email?: string; avatar_url?: string }>();
  
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, display_name, email, avatar_url")
    .in("id", userIds);

  return new Map(profiles?.map(p => [p.id, { display_name: p.display_name, email: p.email, avatar_url: p.avatar_url }]) || []);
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
          
          const userIds = xpData.map(item => item.user_id);
          const profileMap = await fetchProfilesForUsers(userIds);
          
          data = xpData.map((item, index) => ({
            user_id: item.user_id,
            display_name: profileMap.get(item.user_id)?.display_name || 
                         profileMap.get(item.user_id)?.email?.split("@")[0] || "User",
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
          
          const userIds = streakData.map(item => item.user_id);
          const profileMap = await fetchProfilesForUsers(userIds);
          
          data = streakData.map((item, index) => ({
            user_id: item.user_id,
            display_name: profileMap.get(item.user_id)?.display_name || 
                         profileMap.get(item.user_id)?.email?.split("@")[0] || "User",
            avatar_url: profileMap.get(item.user_id)?.avatar_url,
            value: item.current_streak,
            rank: index + 1,
          }));
          break;
        }
        case "rating": {
          const { data: promptData, error } = await supabase
            .from("prompts")
            .select(`
              user_id,
              rating_count,
              average_rating,
              copy_count,
              profiles:user_id (
                display_name,
                avatar_url
              )
            `)
            .eq("is_public", true);

          if (error) throw error;

          // Aggregate by user
          const userStats = new Map<string, {
            user_id: string;
            display_name: string;
            avatar_url?: string;
            total_ratings: number;
            average_rating: number;
            prompt_count: number;
            total_copies: number;
          }>();

          promptData?.forEach((prompt: any) => {
            const userId = prompt.user_id;
            const existing = userStats.get(userId);

            if (existing) {
              existing.total_ratings += prompt.rating_count || 0;
              existing.prompt_count += 1;
              existing.total_copies += prompt.copy_count || 0;
              existing.average_rating = (existing.average_rating * (existing.prompt_count - 1) + (prompt.average_rating || 0)) / existing.prompt_count;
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
            .filter(entry => entry.prompt_count > 0)
            .sort((a, b) => b.average_rating - a.average_rating || b.total_ratings - a.total_ratings)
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
            display_name: profileMap.get(userId)?.display_name || profileMap.get(userId)?.email?.split("@")[0] || "User",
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
            totals[item.user_id] = (totals[item.user_id] || 0) + (item.copy_count || 0);
          });

          const sortedUsers = Object.entries(totals)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 50);
          
          const userIds = sortedUsers.map(([userId]) => userId);
          const profileMap = await fetchProfilesForUsers(userIds);

          data = sortedUsers.map(([userId, total], index) => ({
            user_id: userId,
            display_name: profileMap.get(userId)?.display_name || profileMap.get(userId)?.email?.split("@")[0] || "User",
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

function getRankIcon(rank: number) {
  switch (rank) {
    case 1:
      return <Crown className="h-6 w-6 text-amber-400" />;
    case 2:
      return <Trophy className="h-6 w-6 text-zinc-400" />;
    case 3:
      return <Medal className="h-6 w-6 text-amber-600" />;
    default:
      return <span className="text-lg font-bold text-muted-foreground">#{rank}</span>;
  }
}

function getValueLabel(type: LeaderboardType, entry: LeaderboardEntry): string {
  switch (type) {
    case "xp":
      return `${entry.value.toLocaleString()} XP`;
    case "streak":
      return `${entry.value} days`;
    case "rating":
      return ""; // Rating shows StarRating component instead
    case "prompts":
      return `${entry.value} prompts`;
    case "copies":
      return `${entry.value} copies`;
  }
}

export default function Leaderboard() {
  const [activeTab, setActiveTab] = useState<LeaderboardType>("xp");
  const { data: leaderboard, isLoading } = useLeaderboard(activeTab);
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="text-center space-y-2 relative">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate("/community-showcase")}
            className="absolute left-0 top-1/2 -translate-y-1/2"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-4xl font-bold flex items-center justify-center gap-3">
            <Crown className="h-8 w-8 text-primary" />
            Community Leaderboard
          </h1>
          <p className="text-muted-foreground">
            Top community contributors ranked by XP, streaks, ratings, and more
          </p>
        </div>

        <Card className="glass-card border-primary/30">
          <CardHeader>
            <CardTitle>Leaderboard</CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as LeaderboardType)}>
              <TabsList className="grid w-full grid-cols-5 mb-4">
                <TabsTrigger value="xp" className="flex items-center gap-1 text-xs sm:text-sm">
                  <TrendingUp className="h-4 w-4" />
                  <span className="hidden sm:inline">XP</span>
                </TabsTrigger>
                <TabsTrigger value="streak" className="flex items-center gap-1 text-xs sm:text-sm">
                  <Flame className="h-4 w-4" />
                  <span className="hidden sm:inline">Streaks</span>
                </TabsTrigger>
                <TabsTrigger value="rating" className="flex items-center gap-1 text-xs sm:text-sm">
                  <Star className="h-4 w-4" />
                  <span className="hidden sm:inline">Rating</span>
                </TabsTrigger>
                <TabsTrigger value="prompts" className="flex items-center gap-1 text-xs sm:text-sm">
                  <FileText className="h-4 w-4" />
                  <span className="hidden sm:inline">Prompts</span>
                </TabsTrigger>
                <TabsTrigger value="copies" className="flex items-center gap-1 text-xs sm:text-sm">
                  <Copy className="h-4 w-4" />
                  <span className="hidden sm:inline">Copies</span>
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </CardContent>
        </Card>

        {isLoading ? (
          <div className="flex justify-center py-12">
            <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          </div>
        ) : !leaderboard || leaderboard.length === 0 ? (
          <Card className="glass-card border-primary/30">
            <CardContent className="py-12">
              <p className="text-center text-muted-foreground">
                No contributors yet. Be the first!
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {leaderboard.map((entry) => (
              <Card
                key={entry.user_id}
                className={cn(
                  "glass-card border-primary/30 transition-all hover:border-primary/50",
                  entry.rank <= 3 && "border-2 bg-gradient-to-r from-amber-500/10 to-transparent"
                )}
              >
                <CardContent className="p-4 sm:p-6">
                  <div className="flex items-center gap-3 sm:gap-4">
                    <div className="flex-shrink-0 w-8 sm:w-12 flex items-center justify-center">
                      {getRankIcon(entry.rank)}
                    </div>
                    
                    <Avatar className="h-8 w-8 sm:h-10 sm:w-10">
                      {entry.avatar_url && <AvatarImage src={entry.avatar_url} alt={entry.display_name} />}
                      <AvatarFallback className="text-xs sm:text-sm">
                        {entry.display_name.slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>

                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-sm sm:text-lg truncate">
                        {entry.display_name || "Anonymous"}
                      </h3>
                      {activeTab === "rating" && entry.average_rating !== undefined && (
                        <div className="flex items-center gap-2 mt-1">
                          <StarRating rating={entry.average_rating} size="sm" />
                          <span className="text-xs text-muted-foreground">
                            ({entry.total_ratings} {entry.total_ratings === 1 ? "rating" : "ratings"})
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex gap-4 sm:gap-6 items-center text-right">
                      {activeTab === "rating" ? (
                        <>
                          <div className="hidden sm:block">
                            <p className="text-xl sm:text-2xl font-bold text-primary">{entry.prompt_count}</p>
                            <p className="text-xs text-muted-foreground">Prompts</p>
                          </div>
                          <div className="hidden sm:block">
                            <p className="text-xl sm:text-2xl font-bold text-primary">{entry.total_copies}</p>
                            <p className="text-xs text-muted-foreground">Copies</p>
                          </div>
                        </>
                      ) : (
                        <div>
                          <p className="text-xl sm:text-2xl font-bold text-primary">
                            {getValueLabel(activeTab, entry)}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
