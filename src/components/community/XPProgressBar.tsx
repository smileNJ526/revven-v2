import { Progress } from "@/components/ui/progress";
import { Zap } from "lucide-react";

interface XPProgressBarProps {
  current: number;
  required: number;
  percentage: number;
  level: number;
  showLabel?: boolean;
}

export function XPProgressBar({ current, required, percentage, level, showLabel }: XPProgressBarProps) {
  return (
    <div className="w-full max-w-md">
      {showLabel && (
        <div className="flex items-center justify-between mb-2 text-sm">
          <span className="text-muted-foreground">Progress to Level {level + 1}</span>
          <span className="flex items-center gap-1 text-primary font-medium">
            <Zap className="h-3 w-3" />
            {current.toLocaleString()} / {required.toLocaleString()} XP
          </span>
        </div>
      )}
      <Progress value={percentage} className="h-3" />
      {!showLabel && (
        <p className="text-xs text-muted-foreground mt-1 text-center">
          {current.toLocaleString()} / {required.toLocaleString()} XP to Level {level + 1}
        </p>
      )}
    </div>
  );
}
