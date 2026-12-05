import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { StepBadge } from "./StepBadge";
import type { TalkingStyle } from "./types";

interface SettingsStepProps {
  talkingStyle: TalkingStyle;
  onTalkingStyleChange: (value: TalkingStyle) => void;
  resolution: string;
  onResolutionChange: (value: string) => void;
  aspectRatio: string;
  onAspectRatioChange: (value: string) => void;
  isDark: boolean;
}

const RESOLUTIONS = ["360p", "480p", "720p", "1080p"];
const ASPECT_RATIOS = ["16:9", "9:16", "1:1"];

export function SettingsStep({
  talkingStyle,
  onTalkingStyleChange,
  resolution,
  onResolutionChange,
  aspectRatio,
  onAspectRatioChange,
  isDark,
}: SettingsStepProps) {
  const portalClass = cn("v2-theme", isDark && "dark");

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <StepBadge>3</StepBadge>
          Choose your settings
        </CardTitle>
        <CardDescription>
          Fine-tune how the finished video looks.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">Style</Label>
            <Select
              value={talkingStyle}
              onValueChange={(v) => onTalkingStyleChange(v as TalkingStyle)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className={portalClass}>
                <SelectItem value="stable">Stable</SelectItem>
                <SelectItem value="expressive">Expressive</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">Resolution</Label>
            <Select value={resolution} onValueChange={onResolutionChange}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className={portalClass}>
                {RESOLUTIONS.map((r) => (
                  <SelectItem key={r} value={r}>
                    {r}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <Label className="text-xs text-muted-foreground">Aspect ratio</Label>
          <div className="flex gap-2">
            {ASPECT_RATIOS.map((opt) => (
              <Button
                key={opt}
                type="button"
                variant={aspectRatio === opt ? "default" : "outline"}
                size="sm"
                onClick={() => onAspectRatioChange(opt)}
                className="flex-1"
              >
                {opt}
              </Button>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
