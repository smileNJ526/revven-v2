import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { Flame } from "lucide-react";

interface StreakCelebrationProps {
  streakDays: number;
  multiplier: number;
  onComplete?: () => void;
}

export function StreakCelebration({ streakDays, multiplier, onComplete }: StreakCelebrationProps) {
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
      className={cn(
        "fixed top-20 left-1/2 -translate-x-1/2 z-50 pointer-events-none",
        "transition-all duration-500",
        isExiting && "opacity-0 -translate-y-4"
      )}
    >
      <div className={cn(
        "relative bg-gradient-to-r from-orange-500 via-red-500 to-orange-500 p-[2px] rounded-2xl",
        "shadow-lg shadow-orange-500/30",
        "animate-in zoom-in-75 duration-300"
      )}>
        {/* Animated fire particles */}
        <div className="absolute -top-4 left-1/2 -translate-x-1/2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Flame
              key={i}
              className="absolute text-orange-400 animate-fire"
              style={{
                left: `${(i - 2) * 12}px`,
                animationDelay: `${i * 0.1}s`,
              }}
              size={20}
            />
          ))}
        </div>

        <div className="bg-background rounded-[14px] px-6 py-4 flex items-center gap-4">
          {/* Fire icon with glow */}
          <div className="relative">
            <div className="absolute inset-0 bg-orange-500 rounded-full blur-lg opacity-50 animate-pulse" />
            <div className="relative bg-gradient-to-br from-orange-400 to-red-500 p-3 rounded-full">
              <Flame className="h-6 w-6 text-white" />
            </div>
          </div>

          {/* Content */}
          <div>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-bold text-foreground">{streakDays} Day Streak!</span>
              {isMilestone && <span className="text-xl">🎉</span>}
            </div>
            <p className="text-sm text-muted-foreground">
              {multiplier > 1 ? (
                <>XP multiplier: <span className="text-orange-500 font-semibold">{multiplier}x</span></>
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
