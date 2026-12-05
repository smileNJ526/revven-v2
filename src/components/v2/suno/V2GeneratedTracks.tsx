import { useState } from "react";
import {
  Play,
  Pause,
  Download,
  Calendar,
  Clock,
  Trash2,
  Loader2,
  Square,
  FileText,
  Copy,
  Volume2,
} from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { useV2AudioPlayer } from "@/components/v2/suno/useV2AudioPlayer";
import type { GeneratedTrack } from "@/components/v2/suno/types";

/**
 * v2 port of src/components/suno/GeneratedTracks.tsx.
 *
 * Behavior parity:
 *  - Single shared audio element (one track plays at a time — matches v1) via
 *    useV2AudioPlayer; play/pause/stop, loading spinner, onended-clears-track.
 *  - Download via the SAME mobileDownload util + filename sanitization + iOS
 *    toast suppression.
 *  - Lyrics Dialog (View Lyrics / Copy) and the delete AlertDialog v1 ships
 *    (existing confirmation — not added).
 *
 * Restyle only: sonner toast -> v2Toast; shadcn primitives + v2 semantic
 * tokens. The v2 audio player is rebuilt with shadcn Slider for seek + volume
 * and keyboard-operable Buttons with aria-labels (the v2 task's enhancement),
 * keeping the identical single-element playback model.
 *
 * MEDIA CHROME EXCEPTION: the hover play overlay over the generated cover art
 * uses `bg-background/60` (a tokenized scrim) rather than a raw color — v2
 * tokens only, documented here for the artwork chrome.
 *
 * Dialog / AlertDialog re-themed for the /v2 portal via `portalClass`.
 */

interface V2GeneratedTracksProps {
  tracks: GeneratedTrack[];
  onDeleteTrack?: (trackId: string) => void;
  portalClass?: string;
}

function formatDuration(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function V2GeneratedTracks({
  tracks,
  onDeleteTrack,
  portalClass,
}: V2GeneratedTracksProps) {
  const [downloadingTrackId, setDownloadingTrackId] = useState<string | null>(
    null,
  );
  const [deletingTrackId, setDeletingTrackId] = useState<string | null>(null);

  const {
    playingTrackId,
    loadingTrackId,
    currentTime,
    duration,
    volume,
    togglePlay,
    stopPlayback,
    seek,
    changeVolume,
  } = useV2AudioPlayer();

  const handleDelete = async (trackId: string) => {
    try {
      setDeletingTrackId(trackId);

      // Stop playback if deleting the currently playing track.
      if (playingTrackId === trackId) {
        stopPlayback();
      }

      await onDeleteTrack?.(trackId);
    } catch (err) {
      console.error("Error during track deletion:", err);
      v2Toast.error({ title: "Failed to delete track. Please try again." });
    } finally {
      setDeletingTrackId(null);
    }
  };

  const downloadTrack = async (
    trackId: string,
    audioUrl: string,
    title: string,
  ) => {
    setDownloadingTrackId(trackId);

    try {
      const { mobileDownload } = await import("@/lib/mobile-download");
      const filename = `${title.replace(/[^a-zA-Z0-9\s-]/g, "")}.mp3`;
      await mobileDownload(audioUrl, filename, {
        toast: (msg) => v2Toast({ title: msg }),
      });
      if (!/iPhone|iPad|iPod/i.test(navigator.userAgent)) {
        v2Toast.success({ title: "Track downloaded successfully!" });
      }
    } catch (error) {
      console.error("Download failed:", error);
      v2Toast.error({ title: "Failed to download track. Please try again." });
    } finally {
      setDownloadingTrackId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-semibold">Your Music Tracks</h2>
        {playingTrackId && (
          <Button
            variant="outline"
            size="sm"
            onClick={stopPlayback}
            className="gap-2"
          >
            <Square className="h-3 w-3 fill-current" aria-hidden />
            Stop Playing
          </Button>
        )}
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {tracks.map((track) => {
          const isPlaying = playingTrackId === track.id;
          const isLoading = loadingTrackId === track.id;

          return (
            <Card key={track.id} className="overflow-hidden">
              <div className="relative aspect-square bg-gradient-to-br from-primary/20 to-primary/5">
                {track.imageUrl ? (
                  <img
                    src={track.imageUrl}
                    alt={track.title}
                    className="h-full w-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = "none";
                    }}
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <span className="text-4xl" aria-hidden>
                      🎵
                    </span>
                  </div>
                )}
                {/* Media chrome scrim over generated artwork — tokenized bg-background. */}
                <div className="absolute inset-0 flex items-center justify-center bg-background/60 opacity-0 backdrop-blur-[1px] transition-opacity hover:opacity-100 focus-within:opacity-100">
                  <Button
                    size="lg"
                    variant="secondary"
                    className="rounded-full"
                    onClick={() => togglePlay(track.id, track.audioUrl)}
                    disabled={isLoading}
                    aria-label={
                      isLoading
                        ? `Loading ${track.title}`
                        : isPlaying
                          ? `Pause ${track.title}`
                          : `Play ${track.title}`
                    }
                  >
                    {isLoading ? (
                      <Loader2 className="h-6 w-6 animate-spin" aria-hidden />
                    ) : isPlaying ? (
                      <Pause className="h-6 w-6" aria-hidden />
                    ) : (
                      <Play className="h-6 w-6" aria-hidden />
                    )}
                  </Button>
                </div>
              </div>
              <CardContent className="space-y-3 p-4">
                <div>
                  <h3 className="line-clamp-1 text-lg font-semibold">
                    {track.title}
                  </h3>
                  <p className="line-clamp-2 text-sm text-muted-foreground">
                    {track.prompt}
                  </p>
                </div>

                {track.tags && (
                  <div className="flex flex-wrap gap-1">
                    {track.tags.split(",").map((tag, idx) => (
                      <span
                        key={idx}
                        className="rounded-full bg-primary/10 px-2 py-1 text-xs text-primary"
                      >
                        {tag.trim()}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <Clock className="h-3 w-3" aria-hidden />
                    {formatDuration(track.duration)}
                  </div>
                  <div className="flex items-center gap-1">
                    <Calendar className="h-3 w-3" aria-hidden />
                    {new Date(track.createTime).toLocaleDateString()}
                  </div>
                </div>

                {/* Seek + volume controls (v2 enhancement, single shared element). */}
                {isPlaying && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="w-9 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                        {formatDuration(currentTime)}
                      </span>
                      <Slider
                        aria-label={`Seek ${track.title}`}
                        value={[currentTime]}
                        min={0}
                        max={duration || track.duration || 0}
                        step={1}
                        onValueChange={(v) => seek(track.id, v[0])}
                        className="flex-1"
                      />
                      <span className="w-9 shrink-0 text-xs tabular-nums text-muted-foreground">
                        {formatDuration(duration || track.duration || 0)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Volume2
                        className="h-4 w-4 shrink-0 text-muted-foreground"
                        aria-hidden
                      />
                      <Slider
                        aria-label="Volume"
                        value={[volume]}
                        min={0}
                        max={1}
                        step={0.01}
                        onValueChange={(v) => changeVolume(v[0])}
                        className="w-28"
                      />
                    </div>
                  </div>
                )}

                <div className="flex gap-2">
                  <Button
                    onClick={() => togglePlay(track.id, track.audioUrl)}
                    className="flex-1"
                    variant={isPlaying ? "default" : "outline"}
                    disabled={isLoading}
                    aria-label={
                      isLoading
                        ? `Loading ${track.title}`
                        : isPlaying
                          ? `Pause ${track.title}`
                          : `Play ${track.title}`
                    }
                  >
                    {isLoading ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
                    ) : isPlaying ? (
                      <Pause className="mr-2 h-4 w-4" aria-hidden />
                    ) : (
                      <Play className="mr-2 h-4 w-4" aria-hidden />
                    )}
                    {isLoading ? "Loading..." : isPlaying ? "Pause" : "Play"}
                  </Button>
                  {track.prompt && (
                    <Dialog>
                      <DialogTrigger asChild>
                        <Button
                          variant="outline"
                          size="icon"
                          title="View Lyrics"
                          aria-label="View lyrics"
                        >
                          <FileText className="h-4 w-4" aria-hidden />
                        </Button>
                      </DialogTrigger>
                      <DialogContent
                        className={cn("z-[300] max-h-[80vh] max-w-lg", portalClass)}
                      >
                        <DialogHeader>
                          <DialogTitle>{track.title} — Lyrics</DialogTitle>
                        </DialogHeader>
                        <div className="relative">
                          <pre className="max-h-[60vh] overflow-y-auto whitespace-pre-wrap rounded-md bg-muted p-4 font-mono text-sm">
                            {track.prompt}
                          </pre>
                          <Button
                            variant="outline"
                            size="sm"
                            className="absolute right-2 top-2 gap-1"
                            onClick={() => {
                              navigator.clipboard.writeText(track.prompt);
                              v2Toast.success({
                                title: "Lyrics copied to clipboard!",
                              });
                            }}
                          >
                            <Copy className="h-3 w-3" aria-hidden />
                            Copy
                          </Button>
                        </div>
                      </DialogContent>
                    </Dialog>
                  )}
                  <Button
                    onClick={() =>
                      downloadTrack(track.id, track.audioUrl, track.title)
                    }
                    variant="outline"
                    size="icon"
                    disabled={downloadingTrackId === track.id}
                    aria-label={`Download ${track.title}`}
                  >
                    {downloadingTrackId === track.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                    ) : (
                      <Download className="h-4 w-4" aria-hidden />
                    )}
                  </Button>
                  {onDeleteTrack && (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          variant="outline"
                          size="icon"
                          className="text-destructive hover:text-destructive"
                          disabled={deletingTrackId === track.id}
                          aria-label={`Delete ${track.title}`}
                        >
                          {deletingTrackId === track.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                          ) : (
                            <Trash2 className="h-4 w-4" aria-hidden />
                          )}
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent
                        className={cn("z-[300]", portalClass)}
                      >
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete Track</AlertDialogTitle>
                          <AlertDialogDescription>
                            Are you sure you want to delete "{track.title}"? This
                            action cannot be undone.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => handleDelete(track.id)}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          >
                            Delete
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
