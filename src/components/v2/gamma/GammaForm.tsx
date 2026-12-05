import { type ChangeEvent } from "react";
import { AlertTriangle, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { TextMode } from "./types";
import {
  DEFAULT_SLIDES,
  LARGE_DECK_THRESHOLD,
  MAX_INPUT_CHARS,
  MAX_SLIDES,
  MIN_SLIDES,
  TEXT_MODE_OPTIONS,
} from "./constants";

interface GammaFormProps {
  inputText: string;
  onInputChange: (e: ChangeEvent<HTMLTextAreaElement>) => void;
  textMode: TextMode;
  onTextModeChange: (mode: TextMode) => void;
  numCards: number;
  onNumCardsChange: (value: number) => void;
  onGenerate: () => void;
  loading: boolean;
  progress: string;
  quotaExceeded: boolean;
  isDark: boolean;
}

export function GammaForm({
  inputText,
  onInputChange,
  textMode,
  onTextModeChange,
  numCards,
  onNumCardsChange,
  onGenerate,
  loading,
  progress,
  quotaExceeded,
  isDark,
}: GammaFormProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Create your presentation</CardTitle>
        <CardDescription>
          Paste your content and choose how it should be turned into slides.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Content */}
        <div className="space-y-2">
          <Label htmlFor="gamma-input">Your content</Label>
          <Textarea
            id="gamma-input"
            placeholder="Paste or write the content for your presentation..."
            value={inputText}
            onChange={onInputChange}
            className="min-h-[220px] text-sm"
          />
          <p className="text-right text-xs text-muted-foreground">
            {inputText.length.toLocaleString()} /{" "}
            {MAX_INPUT_CHARS.toLocaleString()} characters
          </p>
        </div>

        {/* Text processing mode */}
        <div className="space-y-2">
          <Label htmlFor="gamma-mode">How should AI handle your text?</Label>
          <Select
            value={textMode}
            onValueChange={(v) => onTextModeChange(v as TextMode)}
          >
            <SelectTrigger id="gamma-mode">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className={cn("v2-theme", isDark && "dark")}>
              {TEXT_MODE_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Number of slides */}
        <div className="space-y-2">
          <Label htmlFor="gamma-slides">
            Number of slides ({MIN_SLIDES}-{MAX_SLIDES})
          </Label>
          <Input
            id="gamma-slides"
            type="number"
            min={MIN_SLIDES}
            max={MAX_SLIDES}
            value={numCards}
            onChange={(e) =>
              onNumCardsChange(
                Math.min(
                  MAX_SLIDES,
                  Math.max(MIN_SLIDES, parseInt(e.target.value) || DEFAULT_SLIDES),
                ),
              )
            }
          />
          {numCards > LARGE_DECK_THRESHOLD && (
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              Large presentations (20+ slides) may take up to 7 minutes to
              generate.
            </p>
          )}
        </div>

        {/* Generate */}
        <Button
          onClick={onGenerate}
          disabled={
            loading || !inputText || inputText.length < 1 || quotaExceeded
          }
          size="lg"
          className="w-full"
        >
          {loading ? (
            <>
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              {progress || "Generating..."}
            </>
          ) : (
            <>
              <Sparkles className="mr-2 h-5 w-5" />
              Generate presentation
            </>
          )}
        </Button>

        {quotaExceeded && (
          <p className="text-center text-sm text-destructive">
            You've reached your monthly limit. Upgrade your plan to generate more
            presentations.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
