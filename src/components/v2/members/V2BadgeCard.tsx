import { Lock } from "lucide-react";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useV2Shell } from "@/components/v2/V2Layout";

/**
 * v2 port of src/components/community/BadgeCard.tsx.
 * Same badge/earned/earnedAt props and same locked/earned semantics. v1 encodes
 * rarity via raw palette classes; v2 keeps the rarity label but styles the tile
 * with semantic tokens only. Earned tiles are full-opacity; locked tiles are
 * dimmed + grayscale with a lock overlay (parity of meaning).
 */

interface V2Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  category: string;
  xp_reward: number;
  rarity: string;
  is_secret?: boolean;
}

export function V2BadgeCard({
  badge,
  earned = false,
  earnedAt,
  className,
}: {
  badge: V2Badge;
  earned?: boolean;
  earnedAt?: string;
  className?: string;
}) {
  const { isDark, scale } = useV2Shell();

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <div
            className={cn(
              "relative flex h-16 w-16 items-center justify-center rounded-xl border-2 transition-all",
              earned
                ? "border-primary/40 bg-primary/10 shadow-sm"
                : "border-border bg-muted opacity-40 grayscale",
              className,
            )}
            role="img"
            aria-label={`${badge.name}${earned ? " (earned)" : " (locked)"}`}
          >
            <span className="select-none text-2xl" aria-hidden>
              {badge.icon}
            </span>
            {!earned && (
              <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-background/50">
                <Lock className="h-4 w-4 text-muted-foreground" aria-hidden />
              </div>
            )}
          </div>
        </TooltipTrigger>
        <TooltipContent
          className={cn("v2-theme max-w-xs", isDark && "dark")}
          style={{ zoom: scale }}
        >
          <div className="text-center">
            <p className="flex items-center justify-center gap-1 font-semibold text-foreground">
              <span aria-hidden>{badge.icon}</span> {badge.name}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {badge.description}
            </p>
            <div className="mt-2 flex items-center justify-center gap-2">
              <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-xs capitalize text-muted-foreground">
                {badge.rarity}
              </span>
              <span className="text-xs text-primary">+{badge.xp_reward} XP</span>
            </div>
            {earned && earnedAt && (
              <p className="mt-2 text-xs text-muted-foreground">
                Earned {new Date(earnedAt).toLocaleDateString()}
              </p>
            )}
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
