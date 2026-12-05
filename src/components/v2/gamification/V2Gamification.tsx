import { useEffect, useState } from "react";
import { Flame, Sparkles, Star, Trophy } from "lucide-react";

import { cn } from "@/lib/utils";
import { useCommunityStats } from "@/hooks/useCommunityStats";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Skeleton } from "@/components/ui/skeleton";
import { useV2Shell } from "@/components/v2/V2Layout";

/**
 * v2 gamification components: streak counter + streak/level-up celebrations.
 * shadcn primitives + v2 theme tokens only; use inside `.v2-theme`.
 * Business logic (streak tracking, XP) is untouched — same hooks as v1.
 */

export function getStreakMultiplier(streakDays: number): number {
  if (streakDays >= 30) return 2;
  if (streakDays >= 14) return 1.5;
  if (streakDays >= 7) return 1.25;
  if (streakDays >= 3) return 1.1;
  return 1;
}

/* ------------------------------ Streak counter ------------------------------ */

export function V2StreakCounter({
  userId,
  size = "md",
  className,
}: {
  userId?: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const { data: stats, isLoading } = useCommunityStats(userId);
  const { isDark, scale } = useV2Shell();

  if (isLoading || !stats) {
    return (
      <Skeleton
        className={cn(
          "rounded-full",
          size === "sm" ? "h-6 w-12" : "h-8 w-16",
          className,
        )}
      />
    );
  }

  const streak = stats.current_streak;
  const multiplier = getStreakMultiplier(streak);
  const active = streak > 0;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <div
            tabIndex={0}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              active
                ? "border-primary/30 bg-primary/10 text-primary"
                : "border-border bg-muted text-muted-foreground",
              size === "sm" ? "text-xs" : "text-sm",
              className,
            )}
          >
            <Flame
              size={size === "sm" ? 14 : 16}
              className={cn(active && "motion-safe:animate-pulse")}
              aria-hidden
            />
            <span>{streak}</span>
            <span className="sr-only">day streak</span>
          </div>
        </TooltipTrigger>
        {/* Tooltip portals to body — re-apply theme scope + zoom */}
        <TooltipContent
          className={cn("v2-theme text-center", isDark && "dark")}
          style={{ zoom: scale }}
        >
          <p className="font-semibold">{streak} Day Streak</p>
          <p className="text-xs text-muted-foreground">
            Longest: {stats.longest_streak} days
          </p>
          {multiplier > 1 && (
            <p className="mt-1 text-xs font-medium text-primary">
              {multiplier}x XP bonus active
            </p>
          )}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/* --------------------------- Streak celebration ----------------------------- */

export function V2StreakCelebration({
  streakDays,
  multiplier,
  onComplete,
}: {
  streakDays: number;
  multiplier: number;
  onComplete?: () => void;
}) {
  const [isVisible, setIsVisible] = useState(true);
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    const exitTimer = setTimeout(() => setIsExiting(true), 3000);
    const hideTimer = setTimeout(() => {
      setIsVisible(false);
      onComplete?.();
    }, 3500);
    return () => {
      clearTimeout(exitTimer);
      clearTimeout(hideTimer);
    };
  }, [onComplete]);

  if (!isVisible) return null;

  const isMilestone = [7, 14, 30, 50, 100].includes(streakDays);

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "pointer-events-none fixed left-1/2 top-20 z-50 -translate-x-1/2 transition-all duration-500",
        isExiting && "-translate-y-4 opacity-0",
      )}
    >
      <div
        className={cn(
          "relative rounded-2xl border border-primary/40 bg-card shadow-lg shadow-primary/20",
          "motion-safe:animate-in motion-safe:zoom-in-75 motion-safe:duration-300",
        )}
      >
        {/* Flame particles */}
        <div className="absolute -top-4 left-1/2 -translate-x-1/2" aria-hidden>
          {Array.from({ length: 5 }).map((_, i) => (
            <Flame
              key={i}
              className="absolute text-primary motion-safe:animate-fire"
              style={{ left: `${(i - 2) * 12}px`, animationDelay: `${i * 0.1}s` }}
              size={18}
            />
          ))}
        </div>

        <div className="flex items-center gap-4 rounded-2xl px-6 py-4">
          <div className="relative" aria-hidden>
            <div className="absolute inset-0 rounded-full bg-primary opacity-40 blur-lg motion-safe:animate-pulse" />
            <div className="relative rounded-full bg-primary p-3">
              <Flame className="h-6 w-6 text-primary-foreground" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-bold text-foreground">
                {streakDays} Day Streak!
              </span>
              {isMilestone && (
                <Sparkles className="h-5 w-5 text-primary" aria-hidden />
              )}
            </div>
            <p className="text-sm text-muted-foreground">
              {multiplier > 1 ? (
                <>
                  XP multiplier:{" "}
                  <span className="font-semibold text-primary">{multiplier}x</span>
                </>
              ) : (
                "Keep it going!"
              )}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* --------------------------- Level-up celebration --------------------------- */

const CONFETTI_CLASSES = [
  "bg-primary",
  "bg-primary/70",
  "bg-accent-foreground/60",
  "bg-secondary-foreground/50",
  "bg-muted-foreground/60",
];

export function V2LevelUpCelebration({
  oldLevel,
  newLevel,
  rankName,
  onComplete,
}: {
  oldLevel: number;
  newLevel: number;
  rankName: string;
  onComplete?: () => void;
}) {
  const [isVisible, setIsVisible] = useState(true);
  const [phase, setPhase] = useState<"enter" | "show" | "exit">("enter");
  // Randomize once per mount, not per render
  const [confetti] = useState(() =>
    Array.from({ length: 40 }).map((_, i) => ({
      left: Math.random() * 100,
      delay: Math.random() * 2,
      duration: 2 + Math.random() * 2,
      cls: CONFETTI_CLASSES[i % CONFETTI_CLASSES.length],
    })),
  );

  useEffect(() => {
    const showTimer = setTimeout(() => setPhase("show"), 300);
    const exitTimer = setTimeout(() => setPhase("exit"), 4000);
    const hideTimer = setTimeout(() => {
      setIsVisible(false);
      onComplete?.();
    }, 4500);
    return () => {
      clearTimeout(showTimer);
      clearTimeout(exitTimer);
      clearTimeout(hideTimer);
    };
  }, [onComplete]);

  if (!isVisible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center"
    >
      {/* Overlay */}
      <div
        className={cn(
          "absolute inset-0 bg-foreground/40 backdrop-blur-sm transition-opacity duration-500",
          phase === "show" ? "opacity-100" : "opacity-0",
        )}
        aria-hidden
      />

      {/* Confetti */}
      <div className="absolute inset-0 overflow-hidden" aria-hidden>
        {confetti.map((c, i) => (
          <div
            key={i}
            className="absolute motion-safe:animate-confetti motion-reduce:hidden"
            style={{
              left: `${c.left}%`,
              top: "-20px",
              animationDelay: `${c.delay}s`,
              animationDuration: `${c.duration}s`,
            }}
          >
            <div className={cn("h-2.5 w-2.5 rounded-full", c.cls)} />
          </div>
        ))}
      </div>

      {/* Card */}
      <div
        className={cn(
          "relative rounded-3xl border-2 border-primary/50 bg-card p-8 text-center shadow-2xl shadow-primary/25 transition-all duration-500",
          phase === "enter" && "scale-75 opacity-0",
          phase === "show" && "scale-100 opacity-100",
          phase === "exit" && "scale-110 opacity-0",
        )}
      >
        <Sparkles className="absolute -left-4 -top-4 h-7 w-7 text-primary motion-safe:animate-pulse" aria-hidden />
        <Sparkles className="absolute -right-4 -top-4 h-7 w-7 text-primary motion-safe:animate-pulse" style={{ animationDelay: "0.5s" }} aria-hidden />
        <Sparkles className="absolute -bottom-4 -left-4 h-7 w-7 text-primary motion-safe:animate-pulse" style={{ animationDelay: "0.3s" }} aria-hidden />
        <Sparkles className="absolute -bottom-4 -right-4 h-7 w-7 text-primary motion-safe:animate-pulse" style={{ animationDelay: "0.7s" }} aria-hidden />

        <div className="relative mx-auto mb-4 h-20 w-20" aria-hidden>
          <div className="absolute inset-0 rounded-full bg-primary opacity-20 motion-safe:animate-ping" />
          <div className="absolute inset-0 flex items-center justify-center rounded-full bg-primary">
            <Trophy className="h-10 w-10 text-primary-foreground" />
          </div>
        </div>

        <h2 className="mb-2 text-3xl font-bold tracking-tight text-primary">
          Level up!
        </h2>
        <div className="mb-4 flex items-center justify-center gap-3">
          <span className="text-2xl text-muted-foreground">{oldLevel}</span>
          <div className="flex items-center gap-1 text-primary" aria-hidden>
            <Star className="h-4 w-4 fill-current" />
            <Star className="h-5 w-5 fill-current" />
            <Star className="h-4 w-4 fill-current" />
          </div>
          <span className="text-4xl font-bold text-foreground">{newLevel}</span>
        </div>
        <p className="text-lg text-muted-foreground">
          You are now a <span className="font-semibold text-foreground">{rankName}</span>!
        </p>
      </div>
    </div>
  );
}
