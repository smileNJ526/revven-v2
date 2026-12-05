import { useMutation, useQueryClient } from "@tanstack/react-query";
import { UserPlus, UserMinus, Loader2 } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useFollowStatus } from "@/hooks/useFollow";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 port of src/components/community/FollowButton.tsx.
 * Strict flow parity with v1:
 *  - follow status via shared `useFollowStatus` (query key ["follow-status", user.id, target]).
 *  - follow → insert into `user_follows` { follower_id, following_id } (identical payload).
 *  - unfollow → delete from `user_follows` matching follower_id + following_id.
 *  - Unfollow happens immediately on click (no confirmation), exactly like v1.
 *  - Same invalidations as v1's `useFollowMutation`:
 *      ["follow-status", user.id, target], ["community-stats"], ["followers"], ["following"].
 *  - Hidden for own profile / logged-out (identical guard).
 * Deviations (sanctioned): v2Toast instead of sonner. v1 file left untouched.
 */
export function V2FollowButton({
  targetUserId,
  className,
}: {
  targetUserId: string;
  className?: string;
}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { data: isFollowing, isLoading } = useFollowStatus(targetUserId);

  const invalidate = () => {
    queryClient.invalidateQueries({
      queryKey: ["follow-status", user?.id, targetUserId],
    });
    queryClient.invalidateQueries({ queryKey: ["community-stats"] });
    queryClient.invalidateQueries({ queryKey: ["followers"] });
    queryClient.invalidateQueries({ queryKey: ["following"] });
  };

  const follow = useMutation({
    mutationFn: async () => {
      if (!user?.id) throw new Error("Must be logged in");
      const { error } = await supabase.from("user_follows").insert({
        follower_id: user.id,
        following_id: targetUserId,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      invalidate();
      v2Toast.success({ title: "Following!" });
    },
    onError: (error) => {
      console.error("Follow error:", error);
      v2Toast.error({ title: "Failed to follow user" });
    },
  });

  const unfollow = useMutation({
    mutationFn: async () => {
      if (!user?.id) throw new Error("Must be logged in");
      const { error } = await supabase
        .from("user_follows")
        .delete()
        .eq("follower_id", user.id)
        .eq("following_id", targetUserId);
      if (error) throw error;
    },
    onSuccess: () => {
      invalidate();
      v2Toast.success({ title: "Unfollowed" });
    },
    onError: (error) => {
      console.error("Unfollow error:", error);
      v2Toast.error({ title: "Failed to unfollow user" });
    },
  });

  // Don't show button for own profile or if not logged in (parity with v1).
  if (!user || user.id === targetUserId) {
    return null;
  }

  const isPending = follow.isPending || unfollow.isPending;

  const handleClick = () => {
    if (isFollowing) {
      unfollow.mutate();
    } else {
      follow.mutate();
    }
  };

  return (
    <Button
      variant={isFollowing ? "outline" : "default"}
      size="sm"
      onClick={handleClick}
      disabled={isLoading || isPending}
      className={cn(
        isFollowing &&
          "hover:border-destructive hover:bg-destructive hover:text-destructive-foreground",
        className,
      )}
      aria-label={isFollowing ? "Unfollow this member" : "Follow this member"}
    >
      {isPending || isLoading ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      ) : isFollowing ? (
        <>
          <UserMinus className="mr-1 h-4 w-4" aria-hidden />
          Following
        </>
      ) : (
        <>
          <UserPlus className="mr-1 h-4 w-4" aria-hidden />
          Follow
        </>
      )}
    </Button>
  );
}
