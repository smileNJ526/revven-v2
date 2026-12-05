import {
  useCommunityStats,
  getXPForNextLevel,
} from "@/hooks/useCommunityStats";
import { Progress } from "@/components/ui/progress";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useV2Shell } from "@/components/v2/V2Layout";

/**
 * v2 port of src/components/community/UserRankBadge.tsx.
 * Same data source (useCommunityStats), same level/rank derivation and the
 * same XP-to-next-level progress. v1 uses raw per-rank gradient palettes; v2
 * uses a single tokenized Badge (semantic tokens only) to keep parity of
 * information without raw color utilities.
 */
export function V2MemberRankBadge({
  userId,
  showProgress = false,
  className,
}: {
  userId?: string;
  showProgress?: boolean;
  className?: string;
}) {
  const { data: stats, isLoading } = useCommunityStats(userId);
  const { isDark, scale } = useV2Shell();

  if (isLoading || !stats) {
    return (
      <div
        className={cn("h-7 w-24 animate-pulse rounded-full bg-muted", className)}
        aria-hidden
      />
    );
  }

  const xpProgress = getXPForNextLevel(stats.current_xp, stats.level);

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <div className={cn("flex flex-col gap-1", className)}>
            <Badge
              variant="secondary"
              className="gap-1.5 border border-primary/40 bg-primary/10 text-primary"
            >
              <span className="font-bold">Lv.{stats.level}</span>
              <span className="opacity-90">{stats.rank_name}</span>
            </Badge>

            {showProgress && stats.level < 10 && (
              <div className="flex items-center gap-2">
                <Progress
                  value={xpProgress.percentage}
                  className="h-1.5 flex-1"
                />
                <span className="text-xs text-muted-foreground">
                  {xpProgress.current}/{xpProgress.required} XP
                </span>
              </div>
            )}
          </div>
        </TooltipTrigger>
        <TooltipContent className={cn("v2-theme", isDark && "dark")} style={{ zoom: scale }}>
          <div className="text-center">
            <p className="font-semibold text-foreground">
              {stats.rank_name} (Level {stats.level})
            </p>
            <p className="text-xs text-muted-foreground">
              {stats.current_xp.toLocaleString()} XP total
            </p>
            {stats.level < 10 && (
              <p className="text-xs text-muted-foreground">
                {xpProgress.required - xpProgress.current} XP to next level
              </p>
            )}
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
