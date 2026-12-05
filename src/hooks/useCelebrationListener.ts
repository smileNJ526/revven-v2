import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useCelebration } from "@/contexts/CelebrationContext";

/**
 * Hook that listens to real-time XP transactions and activity feed events
 * to trigger celebration animations automatically
 */
export function useCelebrationListener() {
  const { user } = useAuth();
  const { showXPGain, showLevelUp, showBadgeUnlock, showStreakCelebration } = useCelebration();

  useEffect(() => {
    if (!user?.id) return;

    // Listen to XP transactions for this user
    const xpChannel = supabase
      .channel(`xp-transactions-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "xp_transactions",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const { amount, multiplier, description } = payload.new as {
            amount: number;
            multiplier: number;
            description: string | null;
          };
          showXPGain(amount, multiplier, description || undefined);
        }
      )
      .subscribe();

    // Listen to activity feed for this user (level ups, badges, streaks)
    const activityChannel = supabase
      .channel(`activity-celebrations-${user.id}`)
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

          switch (event_type) {
            case "level_up":
              showLevelUp(
                event_data.old_level as number,
                event_data.new_level as number,
                event_data.rank_name as string
              );
              break;
            case "badge_earned":
              showBadgeUnlock(
                event_data.badge_name as string,
                event_data.badge_icon as string || "🏅",
                event_data.badge_rarity as string
              );
              break;
            case "streak_milestone":
              showStreakCelebration(
                event_data.streak_days as number,
                event_data.multiplier as number || 1
              );
              break;
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(xpChannel);
      supabase.removeChannel(activityChannel);
    };
  }, [user?.id, showXPGain, showLevelUp, showBadgeUnlock, showStreakCelebration]);
}
