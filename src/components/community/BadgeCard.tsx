import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Lock } from "lucide-react";

interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  category: string;
  xp_reward: number;
  rarity: string;
  is_secret?: boolean;
}

interface BadgeCardProps {
  badge: Badge;
  earned?: boolean;
  earnedAt?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const RARITY_COLORS: Record<string, { bg: string; border: string; glow: string }> = {
  common: { bg: "bg-zinc-500/20", border: "border-zinc-500/50", glow: "" },
  uncommon: { bg: "bg-emerald-500/20", border: "border-emerald-500/50", glow: "shadow-emerald-500/20" },
  rare: { bg: "bg-blue-500/20", border: "border-blue-500/50", glow: "shadow-blue-500/30" },
  epic: { bg: "bg-purple-500/20", border: "border-purple-500/50", glow: "shadow-purple-500/40" },
  legendary: { bg: "bg-amber-500/20", border: "border-amber-500/50", glow: "shadow-amber-500/50" },
};

export function BadgeCard({ badge, earned = false, earnedAt, size = "md", className }: BadgeCardProps) {
  const rarityStyle = RARITY_COLORS[badge.rarity] || RARITY_COLORS.common;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <div className={cn(
            "relative flex items-center justify-center rounded-xl border-2 transition-all",
            rarityStyle.bg,
            rarityStyle.border,
            earned ? `shadow-lg ${rarityStyle.glow}` : "opacity-40 grayscale",
            {
              "w-12 h-12": size === "sm",
              "w-16 h-16": size === "md",
              "w-20 h-20": size === "lg",
            },
            className
          )}>
            <span className={cn("select-none", {
              "text-xl": size === "sm",
              "text-2xl": size === "md",
              "text-3xl": size === "lg",
            })}>
              {badge.icon}
            </span>
            {!earned && (
              <div className="absolute inset-0 flex items-center justify-center bg-background/50 rounded-xl">
                <Lock size={size === "sm" ? 12 : size === "md" ? 16 : 20} className="text-muted-foreground" />
              </div>
            )}
            {earned && badge.rarity === "legendary" && (
              <div className="absolute inset-0 rounded-xl animate-pulse bg-gradient-to-r from-amber-500/10 via-yellow-500/20 to-amber-500/10" />
            )}
          </div>
        </TooltipTrigger>
        <TooltipContent className="max-w-xs">
          <div className="text-center">
            <p className="font-semibold flex items-center justify-center gap-1">
              {badge.icon} {badge.name}
            </p>
            <p className="text-xs text-muted-foreground mt-1">{badge.description}</p>
            <div className="flex items-center justify-center gap-2 mt-2">
              <span className={cn("text-xs px-2 py-0.5 rounded-full capitalize", rarityStyle.bg, rarityStyle.border)}>
                {badge.rarity}
              </span>
              <span className="text-xs text-amber-500">+{badge.xp_reward} XP</span>
            </div>
            {earned && earnedAt && (
              <p className="text-xs text-muted-foreground mt-2">
                Earned {new Date(earnedAt).toLocaleDateString()}
              </p>
            )}
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
