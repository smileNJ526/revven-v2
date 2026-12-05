import { Flame } from "lucide-react";

import { useCommunityStats } from "@/hooks/useCommunityStats";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useV2Shell } from "@/components/v2/V2Layout";

/**
 * v2 port of src/components/community/StreakCounter.tsx.
 * Same data source (useCommunityStats), same current/longest streak display
 * and bonus messaging. v1 uses raw orange/red palettes; v2 maps the "active"
 * streak state to semantic tokens (primary) only.
 */
export function V2StreakCounter({
  userId,
  className,
}: {
  userId?: string;
  className?: string;
}) {
  const { data: stats, isLoading } = useCommunityStats(userId);
  const { isDark, scale } = useV2Shell();

  if (isLoading || !stats) {
    return (
      <div
        className={cn("h-8 w-16 animate-pulse rounded-full bg-muted", className)}
        aria-hidden
      />
    );
  }

  const active = stats.current_streak > 0;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <div
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-semibold",
              active
                ? "bg-primary/10 text-primary"
                : "bg-muted text-muted-foreground",
              className,
            )}
            aria-label={`${stats.current_streak} day streak`}
          >
            <Flame
              className={cn("h-[18px] w-[18px]", active && "animate-pulse")}
              aria-hidden
            />
            <span>{stats.current_streak}</span>
          </div>
        </TooltipTrigger>
        <TooltipContent className={cn("v2-theme", isDark && "dark")} style={{ zoom: scale }}>
          <div className="text-center">
            <p className="font-semibold text-foreground">
              {stats.current_streak} Day Streak
            </p>
            <p className="text-xs text-muted-foreground">
              Longest: {stats.longest_streak} days
            </p>
            {stats.current_streak >= 3 && (
              <p className="mt-1 text-xs text-primary">
                {stats.current_streak >= 30
                  ? "2x"
                  : stats.current_streak >= 14
                    ? "1.5x"
                    : stats.current_streak >= 7
                      ? "1.25x"
                      : "1.1x"}{" "}
                XP Bonus Active!
              </p>
            )}
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
