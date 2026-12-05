import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { Trophy, Star, Sparkles } from "lucide-react";

interface LevelUpCelebrationProps {
  oldLevel: number;
  newLevel: number;
  rankName: string;
  onComplete?: () => void;
}

export function LevelUpCelebration({ oldLevel, newLevel, rankName, onComplete }: LevelUpCelebrationProps) {
  const [isVisible, setIsVisible] = useState(true);
  const [phase, setPhase] = useState<"enter" | "show" | "exit">("enter");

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
    <div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none">
      {/* Overlay */}
      <div 
        className={cn(
          "absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-500",
          phase === "enter" && "opacity-0",
          phase === "show" && "opacity-100",
          phase === "exit" && "opacity-0"
        )}
      />

      {/* Confetti particles */}
      <div className="absolute inset-0 overflow-hidden">
        {Array.from({ length: 50 }).map((_, i) => (
          <div
            key={i}
            className="absolute animate-confetti"
            style={{
              left: `${Math.random() * 100}%`,
              top: "-20px",
              animationDelay: `${Math.random() * 2}s`,
              animationDuration: `${2 + Math.random() * 2}s`,
            }}
          >
            <div
              className="w-3 h-3 rounded-full"
              style={{
                backgroundColor: ["#FFD700", "#FF6B6B", "#4ECDC4", "#A78BFA", "#F472B6"][
                  Math.floor(Math.random() * 5)
                ],
              }}
            />
          </div>
        ))}
      </div>

      {/* Main content */}
      <div
        className={cn(
          "relative bg-gradient-to-br from-amber-500 via-orange-500 to-red-500 p-1 rounded-3xl shadow-2xl shadow-amber-500/50 transition-all duration-500",
          phase === "enter" && "scale-0 opacity-0",
          phase === "show" && "scale-100 opacity-100",
          phase === "exit" && "scale-110 opacity-0"
        )}
      >
        <div className="bg-background rounded-[22px] p-8 text-center">
          {/* Sparkle decorations */}
          <Sparkles className="absolute -top-4 -left-4 h-8 w-8 text-amber-400 animate-pulse" />
          <Sparkles className="absolute -top-4 -right-4 h-8 w-8 text-amber-400 animate-pulse" style={{ animationDelay: "0.5s" }} />
          <Sparkles className="absolute -bottom-4 -left-4 h-8 w-8 text-amber-400 animate-pulse" style={{ animationDelay: "0.3s" }} />
          <Sparkles className="absolute -bottom-4 -right-4 h-8 w-8 text-amber-400 animate-pulse" style={{ animationDelay: "0.7s" }} />

          {/* Trophy icon */}
          <div className="relative mx-auto w-20 h-20 mb-4">
            <div className="absolute inset-0 bg-gradient-to-br from-amber-400 to-orange-500 rounded-full animate-ping opacity-20" />
            <div className="absolute inset-0 bg-gradient-to-br from-amber-400 to-orange-500 rounded-full flex items-center justify-center">
              <Trophy className="h-10 w-10 text-white" />
            </div>
          </div>

          {/* Text */}
          <h2 className="text-3xl font-bold bg-gradient-to-r from-amber-500 to-orange-500 bg-clip-text text-transparent mb-2">
            LEVEL UP!
          </h2>
          <div className="flex items-center justify-center gap-3 mb-4">
            <span className="text-2xl text-muted-foreground">{oldLevel}</span>
            <div className="flex items-center gap-1 text-amber-500">
              <Star className="h-5 w-5 fill-current" />
              <Star className="h-6 w-6 fill-current" />
              <Star className="h-5 w-5 fill-current" />
            </div>
            <span className="text-4xl font-bold text-foreground">{newLevel}</span>
          </div>
          <p className="text-lg text-muted-foreground">
            You are now a <span className="font-semibold text-foreground">{rankName}</span>!
          </p>
        </div>
      </div>
    </div>
  );
}
