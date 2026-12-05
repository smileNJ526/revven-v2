import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { Zap, TrendingUp, Flame } from "lucide-react";

interface XPGainToastProps {
  amount: number;
  multiplier?: number;
  source?: string;
  onComplete?: () => void;
}

export function XPGainToast({ amount, multiplier = 1, source, onComplete }: XPGainToastProps) {
  const [isVisible, setIsVisible] = useState(true);
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    const exitTimer = setTimeout(() => {
      setIsExiting(true);
    }, 2500);

    const hideTimer = setTimeout(() => {
      setIsVisible(false);
      onComplete?.();
    }, 3000);

    return () => {
      clearTimeout(exitTimer);
      clearTimeout(hideTimer);
    };
  }, [onComplete]);

  if (!isVisible) return null;

  return (
    <div
      className={cn(
        "fixed bottom-24 right-4 z-50 pointer-events-none",
        "animate-in slide-in-from-right-full duration-300",
        isExiting && "animate-out slide-out-to-right-full duration-300"
      )}
    >
      <div className="bg-gradient-to-r from-amber-500 to-orange-500 text-white px-4 py-3 rounded-xl shadow-lg shadow-amber-500/25 flex items-center gap-3">
        <div className="p-2 bg-white/20 rounded-full animate-pulse">
          <Zap className="h-5 w-5" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="text-2xl font-bold">+{amount} XP</span>
            {multiplier > 1 && (
              <span className="text-xs bg-white/20 px-2 py-0.5 rounded-full flex items-center gap-1">
                <Flame className="h-3 w-3" />
                {multiplier}x streak
              </span>
            )}
          </div>
          {source && (
            <p className="text-xs text-white/80">{source}</p>
          )}
        </div>
        <TrendingUp className="h-5 w-5 ml-2 animate-bounce" />
      </div>
    </div>
  );
}
