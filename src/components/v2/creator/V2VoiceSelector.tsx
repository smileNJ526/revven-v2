import { useState, useRef, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Badge } from "@/components/ui/badge";
import { useHeyGenVoices, type HeyGenVoice } from "@/hooks/useHeyGenVoices";
import {
  Play,
  Pause,
  Loader2,
  Volume2,
  AlertCircle,
  Check,
  ChevronsUpDown,
  Mic2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useV2Shell } from "@/components/v2/V2Layout";

/**
 * v2 port of src/components/creator/VoiceSelector.tsx. Strict behavior parity:
 * same HeyGen voice list (read-only reuse of useHeyGenVoices), same audio
 * preview playback (single <Audio>, stop on unmount / popover close / select),
 * same auto-select-first behavior. Only difference: portaled Radix content
 * (Popover) re-applies the v2 theme + zoom via useV2Shell, and styling uses v2
 * semantic tokens.
 */

interface V2VoiceSelectorProps {
  voiceId: string;
  onVoiceChange: (voice: HeyGenVoice) => void;
  disabled?: boolean;
  placeholder?: string;
}

export function V2VoiceSelector({
  voiceId,
  onVoiceChange,
  disabled,
  placeholder = "Select a voice",
}: V2VoiceSelectorProps) {
  const { isDark, scale } = useV2Shell();
  const portalClass = cn("v2-theme", isDark && "dark");
  const { voices, loading, error, refetch } = useHeyGenVoices();
  const [open, setOpen] = useState(false);
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const autoSelectedRef = useRef(false);

  const selectedVoice = useMemo(
    () => voices.find((v) => v.voice_id === voiceId) || null,
    [voices, voiceId],
  );

  useEffect(() => {
    if (!voiceId && voices.length > 0 && !autoSelectedRef.current) {
      autoSelectedRef.current = true;
      onVoiceChange(voices[0]);
    }
  }, [voiceId, voices, onVoiceChange]);

  // Stop any playing preview audio on unmount.
  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      audioRef.current = null;
    };
  }, []);

  const stopPreview = () => {
    audioRef.current?.pause();
    audioRef.current = null;
    setPlayingVoiceId(null);
  };

  const playPreview = (
    voice: HeyGenVoice,
    e?: React.MouseEvent | React.PointerEvent,
  ) => {
    e?.preventDefault();
    e?.stopPropagation();
    if (!voice.previewUrl) return;

    if (playingVoiceId === voice.voice_id) {
      stopPreview();
      return;
    }

    audioRef.current?.pause();
    const audio = new Audio(voice.previewUrl);
    audioRef.current = audio;
    setPlayingVoiceId(voice.voice_id);
    audio.addEventListener("ended", () => setPlayingVoiceId(null));
    audio.addEventListener("error", () => {
      setPlayingVoiceId(null);
      audioRef.current = null;
    });
    audio.play().catch(() => {
      setPlayingVoiceId(null);
      audioRef.current = null;
    });
  };

  const genderTone = (g?: string) => {
    const v = (g || "").toLowerCase();
    if (v === "female")
      return "bg-pink-500/10 text-pink-600 dark:text-pink-400 border-pink-500/20";
    if (v === "male")
      return "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20";
    return "bg-muted text-muted-foreground border-border";
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <Popover
          open={open}
          onOpenChange={(o) => {
            setOpen(o);
            if (!o) stopPreview();
          }}
        >
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              role="combobox"
              aria-expanded={open}
              disabled={
                disabled ||
                (loading && voices.length === 0) ||
                (!loading && voices.length === 0)
              }
              className="flex-1 h-11 justify-between px-3 font-normal"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                  <Mic2 className="h-3.5 w-3.5" />
                </div>
                {loading && voices.length === 0 ? (
                  <span className="text-muted-foreground text-sm flex items-center gap-2">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading
                    voices…
                  </span>
                ) : selectedVoice ? (
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="truncate font-medium text-sm">
                      {selectedVoice.display_name || selectedVoice.name}
                    </span>
                    <span className="text-xs text-muted-foreground shrink-0 hidden sm:inline">
                      {selectedVoice.language?.toUpperCase()}
                    </span>
                  </div>
                ) : (
                  <span className="text-muted-foreground text-sm">
                    {placeholder}
                  </span>
                )}
              </div>
              <ChevronsUpDown className="h-4 w-4 opacity-50 shrink-0" />
            </Button>
          </PopoverTrigger>
          <PopoverContent
            className={cn(
              "p-0 w-[min(calc(100vw-2rem),22rem)] z-[250] pointer-events-auto",
              portalClass,
            )}
            style={{ zoom: scale }}
            align="start"
            sideOffset={6}
          >
            <Command
              filter={(value, search) => {
                if (!search) return 1;
                return value.toLowerCase().includes(search.toLowerCase())
                  ? 1
                  : 0;
              }}
            >
              <CommandInput
                placeholder="Search by name, language, tag…"
                className="h-10"
              />
              <CommandList className="max-h-[45vh]">
                {error && voices.length === 0 && (
                  <div className="flex items-start gap-2 px-3 py-4 text-sm text-destructive">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <p className="line-clamp-2">{error}</p>
                      <button
                        onClick={() => refetch()}
                        className="text-xs underline mt-1"
                      >
                        Retry
                      </button>
                    </div>
                  </div>
                )}
                <CommandEmpty>No voices found.</CommandEmpty>
                <CommandGroup>
                  {voices.map((voice) => {
                    const isPlaying = playingVoiceId === voice.voice_id;
                    const isSelected = voiceId === voice.voice_id;
                    const searchValue = [
                      voice.display_name,
                      voice.name,
                      voice.language,
                      voice.gender,
                      ...voice.tags,
                    ]
                      .filter(Boolean)
                      .join(" ");
                    return (
                      <CommandItem
                        key={voice.voice_id}
                        value={`${voice.voice_id} ${searchValue}`}
                        onSelect={() => {
                          stopPreview();
                          onVoiceChange(voice);
                          setOpen(false);
                        }}
                        className="group px-2 py-2 cursor-pointer aria-selected:bg-accent/60"
                      >
                        <div className="flex items-center gap-2.5 w-full min-w-0">
                          {voice.previewUrl ? (
                            <button
                              type="button"
                              onClick={(e) => playPreview(voice, e)}
                              onPointerDown={(e) => e.stopPropagation()}
                              onMouseDown={(e) => e.stopPropagation()}
                              className={cn(
                                "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-all",
                                isPlaying
                                  ? "bg-primary text-primary-foreground border-primary shadow-sm"
                                  : "bg-background border-border hover:bg-primary/10 hover:border-primary/40 hover:text-primary",
                              )}
                              aria-label={
                                isPlaying ? "Stop preview" : "Play preview"
                              }
                            >
                              {isPlaying ? (
                                <Pause className="h-3.5 w-3.5" />
                              ) : (
                                <Play className="h-3.5 w-3.5 translate-x-[1px]" />
                              )}
                            </button>
                          ) : (
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-dashed border-border text-muted-foreground/50">
                              <Volume2 className="h-3.5 w-3.5" />
                            </div>
                          )}

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium truncate">
                                {voice.display_name || voice.name}
                              </span>
                              {isSelected && (
                                <Check className="h-3.5 w-3.5 text-primary shrink-0" />
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                              {voice.language && (
                                <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                                  {voice.language}
                                </span>
                              )}
                              {voice.gender && (
                                <Badge
                                  variant="outline"
                                  className={cn(
                                    "px-1.5 py-0 text-[10px] font-medium capitalize h-4 leading-none",
                                    genderTone(voice.gender),
                                  )}
                                >
                                  {voice.gender}
                                </Badge>
                              )}
                              {voice.tags.slice(0, 2).map((t) => (
                                <span
                                  key={t}
                                  className="text-[10px] text-muted-foreground/70 truncate"
                                >
                                  · {t}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              </CommandList>
              <div className="border-t border-border px-3 py-2 text-[11px] text-muted-foreground bg-muted/30">
                <span>{voices.length} voices available</span>
              </div>
            </Command>
          </PopoverContent>
        </Popover>

        {selectedVoice?.previewUrl && (
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-11 w-11 shrink-0"
            onClick={() =>
              playingVoiceId === selectedVoice.voice_id
                ? stopPreview()
                : playPreview(selectedVoice)
            }
            title={
              playingVoiceId === selectedVoice.voice_id
                ? "Stop preview"
                : "Play voice preview"
            }
          >
            {playingVoiceId === selectedVoice.voice_id ? (
              <Pause className="h-4 w-4" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </Button>
        )}
      </div>

      {error && voices.length > 0 && (
        <p className="text-xs text-destructive flex items-center gap-1">
          <AlertCircle className="h-3 w-3" />
          {error}
          <button onClick={() => refetch()} className="underline ml-1">
            Retry
          </button>
        </p>
      )}
    </div>
  );
}
