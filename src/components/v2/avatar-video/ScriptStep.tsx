import type { ChangeEvent } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Mic } from "lucide-react";
import { StepBadge } from "./StepBadge";
import { VoiceSelector } from "./VoiceSelector";
import type { HeyGenVoice } from "@/hooks/useHeyGenVoices";

interface ScriptStepProps {
  useAudio: boolean;
  onToggleAudio: (value: boolean) => void;
  prompt: string;
  onPromptChange: (value: string) => void;
  voice: HeyGenVoice | null;
  onVoiceChange: (voice: HeyGenVoice) => void;
  audioPreview: string | null;
  isUploading: boolean;
  onAudioUpload: (e: ChangeEvent<HTMLInputElement>) => void;
  onClearAudio: () => void;
  isGenerating: boolean;
  isDark: boolean;
}

export function ScriptStep({
  useAudio,
  onToggleAudio,
  prompt,
  onPromptChange,
  voice,
  onVoiceChange,
  audioPreview,
  isUploading,
  onAudioUpload,
  onClearAudio,
  isGenerating,
  isDark,
}: ScriptStepProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <CardTitle className="flex items-center gap-2 text-base">
              <StepBadge>2</StepBadge>
              {useAudio ? "Upload audio" : "Write the script"}
            </CardTitle>
            <CardDescription>
              {useAudio
                ? "Upload a voice recording for your avatar to lip-sync to."
                : "Type what your avatar should say, then pick a voice."}
            </CardDescription>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Label
              htmlFor="use-audio"
              className="text-xs text-muted-foreground"
            >
              Use audio
            </Label>
            <Switch
              id="use-audio"
              checked={useAudio}
              onCheckedChange={onToggleAudio}
            />
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {useAudio ? (
          audioPreview ? (
            <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-3">
              <audio controls src={audioPreview} className="w-full" />
              <Button
                variant="outline"
                size="sm"
                onClick={onClearAudio}
                className="w-full"
              >
                Change audio
              </Button>
            </div>
          ) : (
            <label className="group flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-muted/20 p-8 text-center transition-colors hover:border-primary/60 hover:bg-primary/5">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
                {isUploading ? (
                  <Loader2 className="h-6 w-6 animate-spin" />
                ) : (
                  <Mic className="h-6 w-6" />
                )}
              </span>
              <span className="text-sm font-medium text-foreground">
                {isUploading ? "Uploading..." : "Upload an audio file"}
              </span>
              <span className="text-xs text-muted-foreground">
                MP3, WAV, or M4A
              </span>
              <input
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={onAudioUpload}
                disabled={isUploading}
              />
            </label>
          )
        ) : (
          <>
            <div className="relative">
              <Textarea
                value={prompt}
                onChange={(e) => onPromptChange(e.target.value)}
                placeholder="What should your avatar say?"
                className="min-h-32 resize-none pb-7"
                maxLength={5000}
              />
              <span className="pointer-events-none absolute bottom-2 right-3 text-[10px] tabular-nums text-muted-foreground">
                {prompt.length}/5000
              </span>
            </div>

            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">Voice</Label>
              <VoiceSelector
                voiceId={voice?.voice_id || ""}
                onVoiceChange={onVoiceChange}
                disabled={isGenerating}
                isDark={isDark}
              />
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
