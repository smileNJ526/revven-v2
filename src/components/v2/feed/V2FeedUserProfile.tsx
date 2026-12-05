import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";

import { supabase } from "@/integrations/supabase/client";
import { useCommunityStats } from "@/hooks/useCommunityStats";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * v2 port of src/components/community/UserProfileCard.tsx (inline usage only —
 * the v1 Feed uses the inline variant). Strict data parity:
 *  - Same query (queryKey ["member-profile", userId]; profiles.select
 *    display_name, email, avatar_url; .eq id; .single).
 *  - Same stats via useCommunityStats(userId) and the same "Lvl {level}" badge.
 *  - Same displayName / initials derivation.
 * Member link points to /v2/members/:userId (v2 member profile). Restyled with
 * shadcn primitives + v2 tokens only; a11y avatar alt text preserved.
 */
export function V2FeedUserProfile({ userId }: { userId: string }) {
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

  return (
    <Link
      to={`/v2/members/${userId}`}
      className="inline-flex items-center gap-2 rounded-md transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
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
