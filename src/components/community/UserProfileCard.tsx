import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCommunityStats } from "@/hooks/useCommunityStats";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "react-router";

interface UserProfileCardProps {
  userId: string;
  compact?: boolean;
  inline?: boolean;
}

export function UserProfileCard({ userId, compact, inline }: UserProfileCardProps) {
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

  const displayName = profile?.display_name || profile?.email?.split("@")[0] || "User";
  const initials = displayName.slice(0, 2).toUpperCase();
  const avatarUrl = profile?.avatar_url;

  if (inline) {
    return (
      <Link 
        to={`/members/${userId}`}
        className="inline-flex items-center gap-2 hover:opacity-80 transition-opacity"
      >
        <Avatar className="h-6 w-6">
          {avatarUrl && <AvatarImage src={avatarUrl} alt={displayName} />}
          <AvatarFallback className="text-xs bg-primary/10 text-primary">
            {initials}
          </AvatarFallback>
        </Avatar>
        <span className="font-medium text-sm">{displayName}</span>
        {stats && (
          <Badge variant="outline" className="text-xs py-0 h-5">
            Lvl {stats.level}
          </Badge>
        )}
      </Link>
    );
  }

  if (compact) {
    return (
      <Link 
        to={`/members/${userId}`}
        className="flex flex-col items-center text-center hover:opacity-80 transition-opacity"
      >
        <Avatar className="h-10 w-10 mb-1">
          {avatarUrl && <AvatarImage src={avatarUrl} alt={displayName} />}
          <AvatarFallback className="bg-primary/10 text-primary">
            {initials}
          </AvatarFallback>
        </Avatar>
        <span className="text-xs font-medium truncate max-w-[60px]">{displayName}</span>
        {stats && (
          <span className="text-xs text-muted-foreground">Lvl {stats.level}</span>
        )}
      </Link>
    );
  }

  return (
    <Link 
      to={`/members/${userId}`}
      className="flex items-center gap-3 hover:opacity-80 transition-opacity"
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
