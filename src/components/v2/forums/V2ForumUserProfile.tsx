import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";

import { supabase } from "@/integrations/supabase/client";
import { useCommunityStats } from "@/hooks/useCommunityStats";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * v2 port of src/components/community/UserProfileCard.tsx (all three variants:
 * inline / compact / default), used across the forum thread + reply views.
 *
 * Strict data parity with v1:
 *  - Same query (queryKey ["member-profile", userId]; profiles.select
 *    display_name, email, avatar_url; .eq id; .single).
 *  - Same stats via useCommunityStats(userId) and the same "Lvl {level}" /
 *    "Level {level} • {rank_name}" treatments.
 *  - Same displayName / initials derivation, same loading Skeleton.
 * Member link points to /v2/members/:userId (v2 member profile). Restyled with
 * shadcn primitives + v2 tokens only; focus rings + avatar alt text added.
 */

interface V2ForumUserProfileProps {
  userId: string;
  compact?: boolean;
  inline?: boolean;
}

export function V2ForumUserProfile({
  userId,
  compact,
  inline,
}: V2ForumUserProfileProps) {
  const { data: profile, isLoading } = useQuery({
    queryKey: ["member-profile", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("display_name, email, avatar_url")
        .eq("id", userId)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!userId,
  });

  const { data: stats } = useCommunityStats(userId);

  if (isLoading) {
    return <Skeleton className="h-8 w-24" />;
  }

  const displayName =
    profile?.display_name || profile?.email?.split("@")[0] || "User";
  const initials = displayName.slice(0, 2).toUpperCase();
  const avatarUrl = profile?.avatar_url;

  const focusRing =
    "rounded-md transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

  if (inline) {
    return (
      <Link
        to={`/v2/members/${userId}`}
        className={`inline-flex items-center gap-2 ${focusRing}`}
      >
        <Avatar className="h-6 w-6">
          {avatarUrl && <AvatarImage src={avatarUrl} alt={displayName} />}
          <AvatarFallback className="bg-primary/10 text-xs text-primary">
            {initials}
          </AvatarFallback>
        </Avatar>
        <span className="text-sm font-medium">{displayName}</span>
        {stats && (
          <Badge variant="outline" className="h-5 py-0 text-xs">
            Lvl {stats.level}
          </Badge>
        )}
      </Link>
    );
  }

  if (compact) {
    return (
      <Link
        to={`/v2/members/${userId}`}
        className={`flex flex-col items-center text-center ${focusRing}`}
      >
        <Avatar className="mb-1 h-10 w-10">
          {avatarUrl && <AvatarImage src={avatarUrl} alt={displayName} />}
          <AvatarFallback className="bg-primary/10 text-primary">
            {initials}
          </AvatarFallback>
        </Avatar>
        <span className="max-w-[60px] truncate text-xs font-medium">
          {displayName}
        </span>
        {stats && (
          <span className="text-xs text-muted-foreground">
            Lvl {stats.level}
          </span>
        )}
      </Link>
    );
  }

  return (
    <Link
      to={`/v2/members/${userId}`}
      className={`flex items-center gap-3 ${focusRing}`}
    >
      <Avatar className="h-12 w-12">
        {avatarUrl && <AvatarImage src={avatarUrl} alt={displayName} />}
        <AvatarFallback className="bg-primary/10 text-primary">
          {initials}
        </AvatarFallback>
      </Avatar>
      <div>
        <p className="font-medium">{displayName}</p>
        {stats && (
          <p className="text-sm text-muted-foreground">
            Level {stats.level} • {stats.rank_name}
          </p>
        )}
      </div>
    </Link>
  );
}
