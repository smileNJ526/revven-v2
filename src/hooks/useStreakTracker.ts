import { useEffect, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * Updates the user's daily streak (RPC update_user_streak) on mount and
 * shows a toast when the daily bonus is awarded.
 * Pass variant "v2" inside the /v2 shell so the toast renders in V2Toaster.
 */
export function useStreakTracker(variant: "v1" | "v2" = "v1") {
  const { user } = useAuth();
  const { toast } = useToast();
  const hasTrackedRef = useRef(false);

  useEffect(() => {
    if (!user?.id || hasTrackedRef.current) return;

    const updateStreak = async () => {
      try {
        const { data, error } = await supabase.rpc("update_user_streak", {
          p_user_id: user.id,
        });

        if (error) {
          console.error("Error updating streak:", error);
          return;
        }

        hasTrackedRef.current = true;

        // Show toast notifications for streak events
        if (data) {
          const result = data as {
            current_streak: number;
            longest_streak: number;
            streak_broken: boolean;
            daily_bonus_awarded: boolean;
          };

          if (result.daily_bonus_awarded && result.current_streak > 1) {
            if (variant === "v2") {
              v2Toast.success({
                title: `${result.current_streak} Day Streak!`,
                description: "+5 XP daily bonus earned",
              });
            } else {
              toast({
                title: `🔥 ${result.current_streak} Day Streak!`,
                description: "+5 XP daily bonus earned",
              });
            }
          }
        }
      } catch (err) {
        console.error("Streak tracking error:", err);
      }
    };

    updateStreak();
  }, [user?.id, toast, variant]);
}
