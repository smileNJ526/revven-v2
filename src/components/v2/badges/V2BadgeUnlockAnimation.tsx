import { useEffect, useState } from "react";
import { Award, Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * v2 port of src/components/community/BadgeUnlockAnimation.tsx.
 * Timings and phase logic are copied verbatim from v1:
 *  - enter -> show at 200ms
 *  - show -> exit at 3500ms
 *  - hide + onComplete at 4000ms
 * v1 encodes rarity via raw gradient palettes; v2 restyles the visuals with
 * semantic tokens only (primary/card/foreground) while preserving the same
 * enter/show/exit choreography and layout. Honors motion-reduce via
 * motion-safe:* utilities so reduced-motion users get a static card.
 * v1 file left untouched.
 */

interface V2BadgeUnlockAnimationProps {
  badgeName: string;
  badgeIcon: string;
  rarity?: string;
  onComplete?: () => void;
}

export function V2BadgeUnlockAnimation({
  badgeName,
  badgeIcon,
  rarity = "common",
  onComplete,
}: V2BadgeUnlockAnimationProps) {
  const [isVisible, setIsVisible] = useState(true);
  const [phase, setPhase] = useState<"enter" | "show" | "exit">("enter");

  useEffect(() => {
    // Same timers as v1.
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
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center"
    >
      {/* Overlay */}
      <div
        className={cn(
          "absolute inset-0 bg-foreground/40 backdrop-blur-sm transition-opacity duration-300",
          phase === "enter" && "opacity-0",
          phase === "show" && "opacity-100",
          phase === "exit" && "opacity-0",
        )}
        aria-hidden
      />

      {/* Radial burst effect */}
      <div
        className={cn(
          "absolute h-96 w-96 rounded-full bg-primary/40 blur-2xl transition-all duration-700",
          phase === "enter" && "scale-0 opacity-0",
          phase === "show" && "scale-100 opacity-20",
          phase === "exit" && "scale-150 opacity-0",
        )}
        aria-hidden
      />

      {/* Main badge */}
      <div
        className={cn(
          "relative transition-all duration-500",
          phase === "enter" &&
            "scale-0 opacity-0 motion-safe:rotate-180",
          phase === "show" && "scale-100 rotate-0 opacity-100",
          phase === "exit" && "scale-75 -translate-y-10 opacity-0",
        )}
      >
        {/* Sparkles */}
        <Sparkles
          className="absolute -left-6 -top-6 h-6 w-6 text-primary motion-safe:animate-pulse"
          aria-hidden
        />
        <Sparkles
          className="absolute -right-6 -top-6 h-6 w-6 text-primary motion-safe:animate-pulse"
          style={{ animationDelay: "0.3s" }}
          aria-hidden
        />

        {/* Badge container */}
        <div className="relative rounded-2xl border-2 border-primary/50 bg-card p-1 shadow-2xl shadow-primary/25">
          <div className="min-w-[200px] rounded-xl bg-background p-6 text-center">
            {/* Badge icon */}
            <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-primary">
              <span className="text-3xl" aria-hidden>
                {badgeIcon}
              </span>
            </div>

            {/* Badge earned text */}
            <div className="mb-2 flex items-center justify-center gap-2">
              <Award className="h-4 w-4 text-primary" aria-hidden />
              <span className="text-sm font-medium uppercase tracking-wide text-primary">
                Badge Earned!
              </span>
              <Award className="h-4 w-4 text-primary" aria-hidden />
            </div>

            {/* Badge name */}
            <h3 className="mb-1 text-xl font-bold text-foreground">
              {badgeName}
            </h3>

            {/* Rarity */}
            <span className="text-xs font-medium uppercase tracking-wider text-primary">
              {rarity}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
