import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export interface VideoCreditsState {
  used: number;
  limit: number;
  remaining: number;
  isUnlimited: boolean;
  resetsAt: Date;
  loading: boolean;
  refresh: () => Promise<void>;
}

const DEFAULT_LIMIT = 10;

function nextMonthStart(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
}

/**
 * Video credit balance for the signed-in user.
 *
 * Backed by react-query (shared cache + 60s staleTime) so the many components
 * that display credits (creator tabs, sidebar, chat) don't each fire their own
 * set of Supabase queries on mount. `refresh()` invalidates the shared entry.
 */
export function useVideoCredits(): VideoCreditsState {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["video-credits", user?.id],
    queryFn: async () => {
      // Unlimited roles
      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user!.id)
        .in("role", ["admin", "beast"]);
      const isUnlimited = !!(roles && roles.length > 0);

      // Monthly limit override
      const { data: plan } = await supabase
        .from("user_video_plans")
        .select("monthly_limit")
        .eq("user_id", user!.id)
        .maybeSingle();
      const limit = plan?.monthly_limit ?? DEFAULT_LIMIT;

      // Usage this UTC month
      const now = new Date();
      const monthStart = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
      ).toISOString();

      const [{ count: genCount }, { count: refundCount }] = await Promise.all([
        supabase
          .from("usage_logs")
          .select("*", { count: "exact", head: true })
          .eq("user_id", user!.id)
          .eq("feature_type", "video_generation")
          .gte("created_at", monthStart),
        supabase
          .from("usage_logs")
          .select("*", { count: "exact", head: true })
          .eq("user_id", user!.id)
          .eq("feature_type", "video_generation_refund")
          .gte("created_at", monthStart),
      ]);

      const used = Math.max(0, (genCount ?? 0) - (refundCount ?? 0));
      return { used, limit, isUnlimited };
    },
    enabled: !!user?.id,
    staleTime: 1000 * 60,
  });

  const used = data?.used ?? 0;
  const limit = data?.limit ?? DEFAULT_LIMIT;
  const isUnlimited = data?.isUnlimited ?? false;
  const remaining = isUnlimited ? Infinity : Math.max(0, limit - used);

  return {
    used,
    limit,
    remaining,
    isUnlimited,
    resetsAt: nextMonthStart(),
    loading: isLoading,
    refresh: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["video-credits", user?.id],
      });
    },
  };
}
