import { Button } from "@/components/ui/button";
import { useFollowStatus, useFollowMutation } from "@/hooks/useFollow";
import { useAuth } from "@/contexts/AuthContext";
import { UserPlus, UserMinus, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface FollowButtonProps {
  targetUserId: string;
  size?: "sm" | "default" | "lg";
  variant?: "default" | "outline" | "ghost";
  className?: string;
}

export function FollowButton({ targetUserId, size = "sm", variant = "outline", className }: FollowButtonProps) {
  const { user } = useAuth();
  const { data: isFollowing, isLoading } = useFollowStatus(targetUserId);
  const { follow, unfollow } = useFollowMutation();

  // Don't show button for own profile or if not logged in
  if (!user || user.id === targetUserId) {
    return null;
  }

  const handleClick = () => {
    if (isFollowing) {
      unfollow.mutate(targetUserId);
    } else {
      follow.mutate(targetUserId);
    }
  };

  const isPending = follow.isPending || unfollow.isPending;

  return (
    <Button
      variant={isFollowing ? "outline" : "default"}
      size={size}
      onClick={handleClick}
      disabled={isLoading || isPending}
      className={cn(
        isFollowing && "hover:bg-destructive hover:text-destructive-foreground hover:border-destructive",
        className
      )}
    >
      {isPending || isLoading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : isFollowing ? (
        <>
          <UserMinus className="h-4 w-4 mr-1" />
          Following
        </>
      ) : (
        <>
          <UserPlus className="h-4 w-4 mr-1" />
          Follow
        </>
      )}
    </Button>
  );
}
