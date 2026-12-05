import { useActivityFeed } from "@/hooks/useCommunityStats";
import { useActivityFeedRealtime } from "@/hooks/useActivityFeedRealtime";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { formatDistanceToNow } from "date-fns";
import { Loader2, TrendingUp, Award, Share, Copy, Flame, Target, FileText, MessageSquare } from "lucide-react";
import { cn } from "@/lib/utils";

interface ActivityFeedProps {
  limit?: number;
  className?: string;
}

const EVENT_ICONS: Record<string, { icon: React.ElementType; color: string }> = {
  level_up: { icon: TrendingUp, color: "text-emerald-500" },
  badge_earned: { icon: Award, color: "text-amber-500" },
  prompt_shared: { icon: Share, color: "text-blue-500" },
  prompt_copied: { icon: Copy, color: "text-purple-500" },
  streak_milestone: { icon: Flame, color: "text-orange-500" },
  challenge_completed: { icon: Target, color: "text-cyan-500" },
  post_created: { icon: FileText, color: "text-pink-500" },
  thread_created: { icon: MessageSquare, color: "text-indigo-500" },
};

function getEventMessage(eventType: string, eventData: Record<string, unknown>): string {
  switch (eventType) {
    case "level_up":
      return `reached Level ${eventData.new_level} (${eventData.rank_name})! 🎉`;
    case "badge_earned":
      return `earned the "${eventData.badge_name}" badge! 🏅`;
    case "prompt_shared":
      return `shared a new prompt with the community`;
    case "prompt_copied":
      return `had their prompt copied ${eventData.copy_count || 1} times!`;
    case "streak_milestone":
      return `reached a ${eventData.streak_days}-day streak! 🔥`;
    case "challenge_completed":
      return `completed the "${eventData.challenge_name}" challenge!`;
    case "post_created":
      return `shared a new ${eventData.post_type || "post"}`;
    case "thread_created":
      return `started a discussion: "${eventData.thread_title}"`;
    default:
      return "did something awesome!";
  }
}

export function ActivityFeed({ limit = 50, className }: ActivityFeedProps) {
  const { data: activities, isLoading } = useActivityFeed(limit);
  
  // Enable real-time updates for activity feed
  useActivityFeedRealtime();

  if (isLoading) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle>Activity Feed</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          📣 Activity Feed
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[400px] pr-4">
          <div className="space-y-4">
            {activities?.map((activity) => {
              const eventConfig = EVENT_ICONS[activity.event_type] || EVENT_ICONS.level_up;
              const Icon = eventConfig.icon;
              const profile = activity.profiles as { display_name?: string; email?: string } | null;
              const displayName = profile?.display_name || profile?.email?.split("@")[0] || "User";

              return (
                <div key={activity.id} className="flex items-start gap-3 p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className="text-xs">
                      {displayName.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm">
                      <span className="font-semibold">{displayName}</span>{" "}
                      <span className="text-muted-foreground">
                        {getEventMessage(activity.event_type, activity.event_data as Record<string, unknown>)}
                      </span>
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {formatDistanceToNow(new Date(activity.created_at), { addSuffix: true })}
                    </p>
                  </div>
                  <div className={cn("p-2 rounded-full bg-background", eventConfig.color)}>
                    <Icon size={16} />
                  </div>
                </div>
              );
            })}

            {(!activities || activities.length === 0) && (
              <p className="text-center text-muted-foreground py-8">
                No activity yet. Be the first to make some noise! 🎉
              </p>
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
