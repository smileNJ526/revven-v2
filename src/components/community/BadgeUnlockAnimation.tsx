import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { Award, Sparkles } from "lucide-react";

interface BadgeUnlockAnimationProps {
  badgeName: string;
  badgeIcon: string;
  rarity?: string;
  onComplete?: () => void;
}

const RARITY_COLORS = {
  common: "from-slate-400 to-slate-500",
  uncommon: "from-green-400 to-emerald-500",
  rare: "from-blue-400 to-indigo-500",
  epic: "from-purple-400 to-violet-500",
  legendary: "from-amber-400 to-orange-500",
};

const RARITY_GLOW = {
  common: "shadow-slate-400/30",
  uncommon: "shadow-emerald-400/30",
  rare: "shadow-indigo-400/30",
  epic: "shadow-violet-400/30",
  legendary: "shadow-amber-400/50",
};

export function BadgeUnlockAnimation({ badgeName, badgeIcon, rarity = "common", onComplete }: BadgeUnlockAnimationProps) {
  const [isVisible, setIsVisible] = useState(true);
  const [phase, setPhase] = useState<"enter" | "show" | "exit">("enter");

  const gradientClass = RARITY_COLORS[rarity as keyof typeof RARITY_COLORS] || RARITY_COLORS.common;
  const glowClass = RARITY_GLOW[rarity as keyof typeof RARITY_GLOW] || RARITY_GLOW.common;

  useEffect(() => {
    const showTimer = setTimeout(() => setPhase("show"), 200);
    const exitTimer = setTimeout(() => setPhase("exit"), 3500);
    const hideTimer = setTimeout(() => {
      setIsVisible(false);
      onComplete?.();
    }, 4000);

    return () => {
      clearTimeout(showTimer);
      clearTimeout(exitTimer);
      clearTimeout(hideTimer);
    };
  }, [onComplete]);

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none">
      {/* Overlay */}
      <div 
        className={cn(
          "absolute inset-0 bg-black/50 backdrop-blur-sm transition-opacity duration-300",
          phase === "enter" && "opacity-0",
          phase === "show" && "opacity-100",
          phase === "exit" && "opacity-0"
        )}
      />

      {/* Radial burst effect */}
      <div
        className={cn(
          "absolute w-96 h-96 rounded-full transition-all duration-700",
          `bg-gradient-radial ${gradientClass}`,
          phase === "enter" && "scale-0 opacity-0",
          phase === "show" && "scale-100 opacity-20",
          phase === "exit" && "scale-150 opacity-0"
        )}
      />

      {/* Main badge */}
      <div
        className={cn(
          "relative transition-all duration-500",
          phase === "enter" && "scale-0 rotate-180 opacity-0",
          phase === "show" && "scale-100 rotate-0 opacity-100",
          phase === "exit" && "scale-75 opacity-0 -translate-y-10"
        )}
      >
        {/* Sparkles */}
        <Sparkles className="absolute -top-6 -left-6 h-6 w-6 text-amber-400 animate-pulse" />
        <Sparkles className="absolute -top-6 -right-6 h-6 w-6 text-amber-400 animate-pulse" style={{ animationDelay: "0.3s" }} />

        {/* Badge container */}
        <div className={cn(
          "relative p-1 rounded-2xl bg-gradient-to-br shadow-2xl",
          gradientClass,
          glowClass
        )}>
          <div className="bg-background rounded-xl p-6 text-center min-w-[200px]">
            {/* Badge icon */}
            <div className={cn(
              "mx-auto w-16 h-16 rounded-full bg-gradient-to-br flex items-center justify-center mb-3",
              gradientClass
            )}>
              <span className="text-3xl">{badgeIcon}</span>
            </div>

            {/* Badge earned text */}
            <div className="flex items-center justify-center gap-2 mb-2">
              <Award className="h-4 w-4 text-amber-500" />
              <span className="text-sm font-medium text-amber-500 uppercase tracking-wide">
                Badge Earned!
              </span>
              <Award className="h-4 w-4 text-amber-500" />
            </div>

            {/* Badge name */}
            <h3 className="text-xl font-bold text-foreground mb-1">
              {badgeName}
            </h3>

            {/* Rarity */}
            <span className={cn(
              "text-xs font-medium uppercase tracking-wider bg-gradient-to-r bg-clip-text text-transparent",
              gradientClass
            )}>
              {rarity}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
