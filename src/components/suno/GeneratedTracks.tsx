import { useState, useRef, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Play, Pause, Download, Calendar, Clock, Trash2, Loader2, Square, FileText, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import type { GeneratedTrack } from "@/pages/SunoStudio";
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

interface GeneratedTracksProps {
  tracks: GeneratedTrack[];
  onDeleteTrack?: (trackId: string) => void;
}

export const GeneratedTracks = ({ tracks, onDeleteTrack }: GeneratedTracksProps) => {
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const [loadingTrackId, setLoadingTrackId] = useState<string | null>(null);
  const [downloadingTrackId, setDownloadingTrackId] = useState<string | null>(null);
  const [deletingTrackId, setDeletingTrackId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      try {
        audioRef.current?.pause();
        audioRef.current = null;
      } catch (err) {
        console.warn('Audio cleanup error:', err);
      }
    };
  }, []);

  const stopPlayback = () => {
    try {
      audioRef.current?.pause();
      audioRef.current = null;
      setPlayingTrackId(null);
      setLoadingTrackId(null);
    } catch (err) {
      console.warn('Error stopping playback:', err);
    }
  };

  const togglePlay = (trackId: string, audioUrl: string) => {
    if (playingTrackId === trackId) {
      // Pause current track
      audioRef.current?.pause();
      setPlayingTrackId(null);
    } else {
      // Stop any currently playing track
      audioRef.current?.pause();
      setLoadingTrackId(trackId);
      
      // Create new audio and play
      const audio = new Audio(audioUrl);
      audioRef.current = audio;
      
      audio.oncanplaythrough = () => {
        setLoadingTrackId(null);
      };
      
      audio.play().then(() => {
        setLoadingTrackId(null);
      }).catch((err) => {
        console.error('Failed to play audio:', err);
        setLoadingTrackId(null);
        setPlayingTrackId(null);
      });
      
      audio.onended = () => {
        setPlayingTrackId(null);
      };
      
      setPlayingTrackId(trackId);
    }
  };

  const handleDelete = async (trackId: string) => {
    try {
      setDeletingTrackId(trackId);
      
      // Stop playback if deleting the currently playing track
      if (playingTrackId === trackId) {
        stopPlayback();
      }

      await onDeleteTrack?.(trackId);
    } catch (err) {
      console.error('Error during track deletion:', err);
      toast.error('Failed to delete track. Please try again.');
    } finally {
      setDeletingTrackId(null);
    }
  };

  const downloadTrack = async (trackId: string, audioUrl: string, title: string) => {
    setDownloadingTrackId(trackId);
    
    try {
      const { mobileDownload } = await import("@/lib/mobile-download");
      const filename = `${title.replace(/[^a-zA-Z0-9\s-]/g, '')}.mp3`;
      await mobileDownload(audioUrl, filename, {
        toast: (msg) => toast.info(msg),
      });
      if (!/iPhone|iPad|iPod/i.test(navigator.userAgent)) {
        toast.success("Track downloaded successfully!");
      }
    } catch (error) {
      console.error('Download failed:', error);
      toast.error("Failed to download track. Please try again.");
    } finally {
      setDownloadingTrackId(null);
    }
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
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
            <Square className="h-3 w-3 fill-current" />
            Stop Playing
          </Button>
        )}
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {tracks.map((track) => (
          <Card key={track.id} className="overflow-hidden">
            <div className="relative aspect-square bg-gradient-to-br from-primary/20 to-primary/5">
              {track.imageUrl ? (
                <img
                  src={track.imageUrl}
                  alt={track.title}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = 'none';
                  }}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <span className="text-4xl">🎵</span>
                </div>
              )}
              <div className="absolute inset-0 bg-black/40 opacity-0 hover:opacity-100 transition-opacity flex items-center justify-center">
                <Button 
                  size="lg" 
                  variant="secondary" 
                  className="rounded-full"
                  onClick={() => togglePlay(track.id, track.audioUrl)}
                  disabled={loadingTrackId === track.id}
                >
                  {loadingTrackId === track.id ? (
                    <Loader2 className="h-6 w-6 animate-spin" />
                  ) : playingTrackId === track.id ? (
                    <Pause className="h-6 w-6" />
                  ) : (
                    <Play className="h-6 w-6" />
                  )}
                </Button>
              </div>
            </div>
            <CardContent className="p-4 space-y-3">
              <div>
                <h3 className="font-semibold text-lg line-clamp-1">{track.title}</h3>
                <p className="text-sm text-muted-foreground line-clamp-2">{track.prompt}</p>
              </div>
              
              {track.tags && (
                <div className="flex flex-wrap gap-1">
                  {track.tags.split(',').map((tag, idx) => (
                    <span
                      key={idx}
                      className="text-xs px-2 py-1 bg-primary/10 text-primary rounded-full"
                    >
                      {tag.trim()}
                    </span>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <div className="flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {formatDuration(track.duration)}
                </div>
                <div className="flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  {new Date(track.createTime).toLocaleDateString()}
                </div>
              </div>

              <div className="flex gap-2">
                <Button
                  onClick={() => togglePlay(track.id, track.audioUrl)}
                  className="flex-1"
                  variant={playingTrackId === track.id ? "default" : "outline"}
                  disabled={loadingTrackId === track.id}
                >
                  {loadingTrackId === track.id ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : playingTrackId === track.id ? (
                    <Pause className="h-4 w-4 mr-2" />
                  ) : (
                    <Play className="h-4 w-4 mr-2" />
                  )}
                  {loadingTrackId === track.id ? "Loading..." : playingTrackId === track.id ? "Pause" : "Play"}
                </Button>
                {track.prompt && (
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button variant="outline" size="icon" title="View Lyrics">
                        <FileText className="h-4 w-4" />
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-lg max-h-[80vh] z-[300]">
                      <DialogHeader>
                        <DialogTitle>{track.title} — Lyrics</DialogTitle>
                      </DialogHeader>
                      <div className="relative">
                        <pre className="whitespace-pre-wrap font-mono text-sm bg-muted p-4 rounded-md max-h-[60vh] overflow-y-auto">
                          {track.prompt}
                        </pre>
                        <Button
                          variant="outline"
                          size="sm"
                          className="absolute top-2 right-2 gap-1"
                          onClick={() => {
                            navigator.clipboard.writeText(track.prompt);
                            toast.success("Lyrics copied to clipboard!");
                          }}
                        >
                          <Copy className="h-3 w-3" />
                          Copy
                        </Button>
                      </div>
                    </DialogContent>
                  </Dialog>
                )}
                <Button
                  onClick={() => downloadTrack(track.id, track.audioUrl, track.title)}
                  variant="outline"
                  size="icon"
                  disabled={downloadingTrackId === track.id}
                >
                  {downloadingTrackId === track.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4" />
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
                      >
                        {deletingTrackId === track.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent className="z-[300]">
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete Track</AlertDialogTitle>
                        <AlertDialogDescription>
                          Are you sure you want to delete "{track.title}"? This action cannot be undone.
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
        ))}
      </div>
    </div>
  );
};
