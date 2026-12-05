import { cn } from "@/lib/utils";
import { useCommunityStats } from "@/hooks/useCommunityStats";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Flame, Snowflake } from "lucide-react";

interface StreakCounterProps {
  userId?: string;
  size?: "sm" | "md" | "lg";
  showFreezes?: boolean;
  className?: string;
}

export function StreakCounter({ userId, size = "md", showFreezes = false, className }: StreakCounterProps) {
  const { data: stats, isLoading } = useCommunityStats(userId);

  if (isLoading || !stats) {
    return (
      <div className={cn("animate-pulse bg-muted rounded-full", {
        "h-6 w-12": size === "sm",
        "h-8 w-16": size === "md",
        "h-10 w-20": size === "lg",
      }, className)} />
    );
  }

  const streakIntensity = Math.min(stats.current_streak, 30);
  const flameSize = size === "sm" ? 14 : size === "md" ? 18 : 22;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <div className={cn(
            "inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold transition-all",
            stats.current_streak > 0 
              ? "bg-gradient-to-r from-orange-500/20 to-red-500/20 text-orange-500" 
              : "bg-muted text-muted-foreground",
            {
              "text-xs": size === "sm",
              "text-sm": size === "md",
              "text-base": size === "lg",
            },
            className
          )}>
            <Flame 
              size={flameSize} 
              className={cn(
                "transition-all",
                stats.current_streak > 0 && "animate-pulse",
                stats.current_streak >= 7 && "text-orange-400",
                stats.current_streak >= 14 && "text-orange-500",
                stats.current_streak >= 30 && "text-red-500"
              )}
              style={{
                filter: stats.current_streak > 0 
                  ? `drop-shadow(0 0 ${Math.min(streakIntensity, 10)}px rgba(249, 115, 22, 0.5))` 
                  : undefined
              }}
            />
            <span>{stats.current_streak}</span>
            {showFreezes && (
              <div className="flex items-center gap-0.5 ml-1 text-cyan-400">
                <Snowflake size={flameSize - 4} />
              </div>
            )}
          </div>
        </TooltipTrigger>
        <TooltipContent>
          <div className="text-center">
            <p className="font-semibold">{stats.current_streak} Day Streak</p>
            <p className="text-xs text-muted-foreground">
              Longest: {stats.longest_streak} days
            </p>
            {stats.current_streak >= 3 && (
              <p className="text-xs text-orange-400 mt-1">
                🔥 {stats.current_streak >= 30 ? "2x" : stats.current_streak >= 14 ? "1.5x" : stats.current_streak >= 7 ? "1.25x" : "1.1x"} XP Bonus Active!
              </p>
            )}
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
