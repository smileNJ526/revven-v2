import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Film, Video, Radio } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ScriptType } from "./types";

interface ScriptTypeSelectorProps {
  scriptType: ScriptType;
  onScriptTypeChange: (type: ScriptType) => void;
  customAngle: string;
  onCustomAngleChange: (angle: string) => void;
  targetDuration: string;
  onTargetDurationChange: (duration: string) => void;
  isDark: boolean;
}

const scriptTypes = [
  {
    value: "shorts" as const,
    label: "Shorts",
    description: "30-60 second vertical video",
    icon: Film,
  },
  {
    value: "long_form" as const,
    label: "Long-form",
    description: "10-20 minute deep dive",
    icon: Video,
  },
  {
    value: "live" as const,
    label: "Live stream",
    description: "Talking points and engagement",
    icon: Radio,
  },
];

export const ScriptTypeSelector = ({
  scriptType,
  onScriptTypeChange,
  customAngle,
  onCustomAngleChange,
  targetDuration,
  onTargetDurationChange,
  isDark,
}: ScriptTypeSelectorProps) => {
  return (
    <section className="rounded-2xl border border-border/60 bg-card p-5 sm:p-6">
      <h2 className="text-base font-semibold text-foreground">
        Script configuration
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Pick a format and add your angle. We tailor the script to match.
      </p>

      <div className="mt-4 space-y-3">
        <Label>Script type</Label>
        <div className="grid gap-3 sm:grid-cols-3">
          {scriptTypes.map((type) => {
            const selected = scriptType === type.value;
            const Icon = type.icon;
            return (
              <Button
                key={type.value}
                type="button"
                variant="outline"
                onClick={() => onScriptTypeChange(type.value)}
                aria-pressed={selected}
                className={cn(
                  "h-auto flex-col items-start gap-0 whitespace-normal rounded-xl p-4 text-left",
                  selected
                    ? "border-primary bg-primary/5 ring-1 ring-primary"
                    : "hover:border-primary/40 hover:bg-muted/40",
                )}
              >
                <Icon
                  className={cn(
                    "mb-2 h-5 w-5",
                    selected ? "text-primary" : "text-muted-foreground",
                  )}
                />
                <span className="text-sm font-medium text-foreground">
                  {type.label}
                </span>
                <span className="text-xs font-normal text-muted-foreground">
                  {type.description}
                </span>
              </Button>
            );
          })}
        </div>
      </div>

      {scriptType === "long_form" && (
        <div className="mt-5 space-y-2">
          <Label>Target duration</Label>
          <Select value={targetDuration} onValueChange={onTargetDurationChange}>
            <SelectTrigger className="sm:w-[220px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className={cn("v2-theme", isDark && "dark")}>
              <SelectItem value="8-10 minutes">8-10 minutes</SelectItem>
              <SelectItem value="10-15 minutes">10-15 minutes</SelectItem>
              <SelectItem value="15-20 minutes">15-20 minutes</SelectItem>
              <SelectItem value="20-30 minutes">20-30 minutes</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="mt-5 space-y-2">
        <Label htmlFor="angle">Your unique angle (optional)</Label>
        <Textarea
          id="angle"
          placeholder="e.g. How this affects small businesses, why this matters for beginners, the contrarian take on this..."
          value={customAngle}
          onChange={(e) => onCustomAngleChange(e.target.value)}
          rows={3}
        />
        <p className="text-xs text-muted-foreground">
          Add your perspective to stand out from other creators covering the same
          story.
        </p>
      </div>
    </section>
  );
};
