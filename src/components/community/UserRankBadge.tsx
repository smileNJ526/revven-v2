import { cn } from "@/lib/utils";
import { useCommunityStats, getXPForNextLevel, XP_THRESHOLDS } from "@/hooks/useCommunityStats";
import { Progress } from "@/components/ui/progress";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface UserRankBadgeProps {
  userId?: string;
  showProgress?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const RANK_COLORS: Record<string, string> = {
  Novice: "from-zinc-400 to-zinc-600",
  Apprentice: "from-emerald-400 to-emerald-600",
  Creator: "from-blue-400 to-blue-600",
  Craftsman: "from-purple-400 to-purple-600",
  Expert: "from-orange-400 to-orange-600",
  Master: "from-red-400 to-red-600",
  Virtuoso: "from-pink-400 to-pink-600",
  Legend: "from-amber-400 to-amber-600",
  Champion: "from-cyan-400 to-cyan-600",
  Mythic: "from-yellow-300 via-amber-400 to-orange-500",
};

export function UserRankBadge({ userId, showProgress = false, size = "md", className }: UserRankBadgeProps) {
  const { data: stats, isLoading } = useCommunityStats(userId);

  if (isLoading || !stats) {
    return (
      <div className={cn("animate-pulse bg-muted rounded-full", {
        "h-6 w-16": size === "sm",
        "h-8 w-20": size === "md",
        "h-10 w-24": size === "lg",
      }, className)} />
    );
  }

  const xpProgress = getXPForNextLevel(stats.current_xp, stats.level);
  const gradient = RANK_COLORS[stats.rank_name] || RANK_COLORS.Novice;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <div className={cn("flex flex-col gap-1", className)}>
            <div className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-white font-semibold bg-gradient-to-r shadow-lg",
              gradient,
              {
                "text-xs": size === "sm",
                "text-sm": size === "md",
                "text-base": size === "lg",
              }
            )}>
              <span className="font-bold">Lv.{stats.level}</span>
              <span className="opacity-90">{stats.rank_name}</span>
            </div>
            
            {showProgress && stats.level < 10 && (
              <div className="flex items-center gap-2">
                <Progress value={xpProgress.percentage} className="h-1.5 flex-1" />
                <span className="text-xs text-muted-foreground">
                  {xpProgress.current}/{xpProgress.required} XP
                </span>
              </div>
            )}
          </div>
        </TooltipTrigger>
        <TooltipContent>
          <div className="text-center">
            <p className="font-semibold">{stats.rank_name} (Level {stats.level})</p>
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
