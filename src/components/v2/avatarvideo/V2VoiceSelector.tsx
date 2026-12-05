import { useState, useRef, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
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

/**
 * v2 port of src/components/creator/VoiceSelector.tsx.
 * Behavior parity EXACT: same useHeyGenVoices hook (edge fn get-heygen-voices),
 * same auto-select-first-voice, preview play/pause, search filter, and retry
 * copy. Restyle only:
 *  - v1 used raw gender tone colors (bg-pink-500 / bg-blue-500). Ported to
 *    tokenized variants (primary for female, accent for male, muted otherwise)
 *    so the badge stays legible under the v2 theme with zero raw color utils.
 *
 * Portaled Popover/Command re-themed via `portalClass` (Radix portals to body,
 * escaping the .v2-theme scope) — same pattern as the suno siblings.
 */

interface V2VoiceSelectorProps {
  voiceId: string;
  onVoiceChange: (voice: HeyGenVoice) => void;
  disabled?: boolean;
  placeholder?: string;
  portalClass?: string;
}

export function V2VoiceSelector({
  voiceId,
  onVoiceChange,
  disabled,
  placeholder = "Select a voice",
  portalClass,
}: V2VoiceSelectorProps) {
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

  // v1 mapped gender -> raw pink/blue; here we use tokenized variants only.
  const genderTone = (g?: string) => {
    const v = (g || "").toLowerCase();
    if (v === "female") return "bg-primary/10 text-primary border-primary/20";
    if (v === "male") return "bg-accent/10 text-accent-foreground border-accent/40";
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
              aria-label="Select a voice"
              disabled={
                disabled ||
                (loading && voices.length === 0) ||
                (!loading && voices.length === 0)
              }
              className="h-11 flex-1 justify-between px-3 font-normal"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                  <Mic2 className="h-3.5 w-3.5" aria-hidden />
                </div>
                {loading && voices.length === 0 ? (
                  <span className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />{" "}
                    Loading voices…
                  </span>
                ) : selectedVoice ? (
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="truncate text-sm font-medium">
                      {selectedVoice.display_name || selectedVoice.name}
                    </span>
                    <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">
                      {selectedVoice.language?.toUpperCase()}
                    </span>
                  </div>
                ) : (
                  <span className="text-sm text-muted-foreground">
                    {placeholder}
                  </span>
                )}
              </div>
              <ChevronsUpDown
                className="h-4 w-4 shrink-0 opacity-50"
                aria-hidden
              />
            </Button>
          </PopoverTrigger>
          <PopoverContent
            className={cn(
              "pointer-events-auto z-[250] w-[min(calc(100vw-2rem),22rem)] p-0",
              portalClass,
            )}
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
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2">{error}</p>
                      <button
                        onClick={() => refetch()}
                        className="mt-1 text-xs underline"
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
                        className="group cursor-pointer px-2 py-2 aria-selected:bg-accent/60"
                      >
                        <div className="flex w-full min-w-0 items-center gap-2.5">
                          {voice.previewUrl ? (
                            <button
                              type="button"
                              onClick={(e) => playPreview(voice, e)}
                              onPointerDown={(e) => e.stopPropagation()}
                              onMouseDown={(e) => e.stopPropagation()}
                              className={cn(
                                "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-all",
                                isPlaying
                                  ? "border-primary bg-primary text-primary-foreground shadow-sm"
                                  : "border-border bg-background hover:border-primary/40 hover:bg-primary/10 hover:text-primary",
                              )}
                              aria-label={
                                isPlaying ? "Stop preview" : "Play preview"
                              }
                            >
                              {isPlaying ? (
                                <Pause className="h-3.5 w-3.5" aria-hidden />
                              ) : (
                                <Play
                                  className="h-3.5 w-3.5 translate-x-[1px]"
                                  aria-hidden
                                />
                              )}
                            </button>
                          ) : (
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-dashed border-border text-muted-foreground/50">
                              <Volume2 className="h-3.5 w-3.5" aria-hidden />
                            </div>
                          )}

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="truncate text-sm font-medium">
                                {voice.display_name || voice.name}
                              </span>
                              {isSelected && (
                                <Check
                                  className="h-3.5 w-3.5 shrink-0 text-primary"
                                  aria-hidden
                                />
                              )}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                              {voice.language && (
                                <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                                  {voice.language}
                                </span>
                              )}
                              {voice.gender && (
                                <Badge
                                  variant="outline"
                                  className={cn(
                                    "h-4 px-1.5 py-0 text-[10px] font-medium capitalize leading-none",
                                    genderTone(voice.gender),
                                  )}
                                >
                                  {voice.gender}
                                </Badge>
                              )}
                              {voice.tags.slice(0, 2).map((t) => (
                                <span
                                  key={t}
                                  className="truncate text-[10px] text-muted-foreground/70"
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
              <div className="border-t border-border bg-muted/30 px-3 py-2 text-[11px] text-muted-foreground">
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
            aria-label={
              playingVoiceId === selectedVoice.voice_id
                ? "Stop preview"
                : "Play voice preview"
            }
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
              <Pause className="h-4 w-4" aria-hidden />
            ) : (
              <Volume2 className="h-4 w-4" aria-hidden />
            )}
          </Button>
        )}
      </div>

      {error && voices.length > 0 && (
        <p className="flex items-center gap-1 text-xs text-destructive">
          <AlertCircle className="h-3 w-3" aria-hidden />
          {error}
          <button onClick={() => refetch()} className="ml-1 underline">
            Retry
          </button>
        </p>
      )}
    </div>
  );
}
