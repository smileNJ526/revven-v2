import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export interface CommunityStats {
  level: number;
  rank_name: string;
  current_xp: number;
  total_xp: number;
  current_streak: number;
  longest_streak: number;
  badge_count: number;
  follower_count: number;
  following_count: number;
  prompt_count: number;
}

export interface XPThreshold {
  level: number;
  xp: number;
  name: string;
}

export const XP_THRESHOLDS: XPThreshold[] = [
  { level: 1, xp: 0, name: "Novice" },
  { level: 2, xp: 100, name: "Apprentice" },
  { level: 3, xp: 300, name: "Creator" },
  { level: 4, xp: 600, name: "Craftsman" },
  { level: 5, xp: 1000, name: "Expert" },
  { level: 6, xp: 1800, name: "Master" },
  { level: 7, xp: 3000, name: "Virtuoso" },
  { level: 8, xp: 5000, name: "Legend" },
  { level: 9, xp: 8000, name: "Champion" },
  { level: 10, xp: 15000, name: "Mythic" },
];

export function getXPForNextLevel(currentXP: number, currentLevel: number): { current: number; required: number; percentage: number } {
  const currentThreshold = XP_THRESHOLDS[currentLevel - 1]?.xp || 0;
  const nextThreshold = XP_THRESHOLDS[currentLevel]?.xp || XP_THRESHOLDS[XP_THRESHOLDS.length - 1].xp;
  
  if (currentLevel >= 10) {
    return { current: currentXP, required: nextThreshold, percentage: 100 };
  }
  
  const xpInCurrentLevel = currentXP - currentThreshold;
  const xpNeededForNextLevel = nextThreshold - currentThreshold;
  const percentage = Math.min(100, (xpInCurrentLevel / xpNeededForNextLevel) * 100);
  
  return { current: xpInCurrentLevel, required: xpNeededForNextLevel, percentage };
}

export function useCommunityStats(userId?: string) {
  const { user } = useAuth();
  const targetUserId = userId || user?.id;

  return useQuery({
    queryKey: ["community-stats", targetUserId],
    queryFn: async (): Promise<CommunityStats> => {
      if (!targetUserId) {
        return {
          level: 1,
          rank_name: "Novice",
          current_xp: 0,
          total_xp: 0,
          current_streak: 0,
          longest_streak: 0,
          badge_count: 0,
          follower_count: 0,
          following_count: 0,
          prompt_count: 0,
        };
      }

      const { data, error } = await supabase.rpc("get_user_community_stats", {
        p_user_id: targetUserId,
      });

      if (error) {
        console.error("Error fetching community stats:", error);
        throw error;
      }

      return data as unknown as CommunityStats;
    },
    enabled: !!targetUserId,
    staleTime: 30000,
  });
}

export function useUserBadges(userId?: string) {
  const { user } = useAuth();
  const targetUserId = userId || user?.id;

  return useQuery({
    queryKey: ["user-badges", targetUserId],
    queryFn: async () => {
      if (!targetUserId) return [];

      const { data, error } = await supabase
        .from("user_badges")
        .select(`
          *,
          badges (*)
        `)
        .eq("user_id", targetUserId)
        .order("earned_at", { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: !!targetUserId,
    staleTime: 30000,
  });
}

export function useAllBadges() {
  return useQuery({
    queryKey: ["all-badges"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("badges")
        .select("*")
        .order("category")
        .order("requirement_value");

      if (error) throw error;
      return data;
    },
    // Badge catalog rarely changes — cache aggressively across mounts.
    staleTime: 1000 * 60 * 5,
  });
}

export function useActivityFeed(limit = 50) {
  return useQuery({
    queryKey: ["activity-feed", limit],
    queryFn: async () => {
      // Fetch activity feed
      const { data: activities, error } = await supabase
        .from("activity_feed")
        .select("*")
        .eq("is_public", true)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (error) throw error;
      if (!activities || activities.length === 0) return [];

      // Get unique user IDs
      const userIds = [...new Set(activities.map(a => a.user_id))];
      
      // Fetch profiles for those users
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, display_name, email")
        .in("id", userIds);

      // Create a map for quick lookup
      const profileMap = new Map(profiles?.map(p => [p.id, p]) || []);

      // Merge activities with profiles
      return activities.map(activity => ({
        ...activity,
        profiles: profileMap.get(activity.user_id) || null,
      }));
    },
  });
}

export function useChallenges() {
  return useQuery({
    queryKey: ["active-challenges"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("challenges")
        .select("*")
        .eq("is_active", true)
        .gte("ends_at", new Date().toISOString())
        .order("ends_at");

      if (error) throw error;
      return data;
    },
  });
}

export function useChallengeProgress() {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["challenge-progress", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];

      const { data, error } = await supabase
        .from("challenge_progress")
        .select(`
          *,
          challenges (*)
        `)
        .eq("user_id", user.id);

      if (error) throw error;
      return data;
    },
    enabled: !!user?.id,
  });
}
