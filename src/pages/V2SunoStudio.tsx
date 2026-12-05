import { useState, useEffect, useCallback } from "react";
import { Music, FileText } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { ToolShell } from "@/components/v2/ToolShell";
import { useV2Theme } from "@/hooks/v2-theme";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2MusicGenerator } from "@/components/v2/suno/V2MusicGenerator";
import { V2GeneratedTracks } from "@/components/v2/suno/V2GeneratedTracks";
import { V2MusicInProgress } from "@/components/v2/suno/V2MusicInProgress";
import { V2LyricsGenerator } from "@/components/v2/suno/V2LyricsGenerator";
import type { GeneratedTrack } from "@/components/v2/suno/types";
import {
  getActiveMusicJobs,
  clearMusicJob,
  type PendingMusicJob,
} from "@/hooks/usePendingMusicJob";

/**
 * v2 port of src/pages/SunoStudio.tsx
 * (Tools > "Revven Music Studio"; v1 route "/suno-studio",
 * v2 route "/v2/suno-studio").
 *
 * Strict behavior parity (backend OUT OF SCOPE — edge fns/tables/payloads
 * reused verbatim):
 *  - Music/Lyrics tabs. Music tab: in-progress jobs banner + generation form +
 *    saved-track grid; Lyrics tab: standalone generator.
 *  - Saved tracks come from `music_tracks` (user_id, order created_at desc),
 *    mapped to the same GeneratedTrack shape.
 *  - Active jobs come from `pending_music_jobs` via getActiveMusicJobs; cancel /
 *    view / dismiss all funnel through clearMusicJob exactly as v1.
 *  - Delete removes the `music_tracks` row then best-effort cleans up
 *    `music-tracks` storage objects (same extractStoragePath marker + toasts).
 *  - Generation lifecycle (edge fns / polling / credits) lives in
 *    V2MusicGenerator and is unchanged.
 *
 * Restyle only: wrapped in the ToolShell chrome; sonner toast -> v2Toast;
 * AlertDialog / Dialog portals re-themed via a useV2Theme-derived portalClass.
 * No confirmations added (the cancel + delete AlertDialogs exist in v1). v1
 * files untouched.
 */

export default function V2SunoStudio() {
  return (
    <ToolShell
      icon={<Music className="h-5 w-5" />}
      title="Revven Music Studio"
      subtitle="Generate original AI music and lyrics"
    >
      <V2SunoStudioContent />
    </ToolShell>
  );
}

function V2SunoStudioContent() {
  const { user } = useAuth();
  const { isDark } = useV2Theme();
  const portalClass = cn("v2-theme", isDark && "dark");

  const [savedTracks, setSavedTracks] = useState<GeneratedTrack[]>([]);
  const [activeMusicJobs, setActiveMusicJobs] = useState<PendingMusicJob[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Fetch saved tracks from database.
  const fetchSavedTracks = useCallback(async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from("music_tracks")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching saved tracks:", error);
        v2Toast.error({ title: "Failed to load saved tracks" });
      } else if (data) {
        const tracks: GeneratedTrack[] = data.map((track) => ({
          id: track.id,
          audioUrl: track.audio_url,
          imageUrl: track.image_url || "",
          title: track.title,
          prompt: track.prompt || "",
          tags: track.tags || "",
          duration: Number(track.duration) || 0,
          createTime: track.created_at,
        }));
        setSavedTracks(tracks);
      }
    } catch (err) {
      console.error("Error fetching saved tracks:", err);
    }
  }, [user]);

  // Fetch active jobs from database - using standalone function.
  const fetchActiveJobs = useCallback(async () => {
    if (!user) return;

    try {
      const jobs = await getActiveMusicJobs(user.id);
      setActiveMusicJobs(jobs);
    } catch (err) {
      console.error("Error fetching active jobs:", err);
    }
  }, [user]);

  // Initial load.
  useEffect(() => {
    const loadData = async () => {
      if (!user) {
        setIsLoading(false);
        return;
      }

      await Promise.all([fetchSavedTracks(), fetchActiveJobs()]);
      setIsLoading(false);
    };

    loadData();
  }, [user, fetchSavedTracks, fetchActiveJobs]);

  const handleTracksGenerated = useCallback(() => {
    // Refresh tracks from database after generation completes.
    fetchSavedTracks();
  }, [fetchSavedTracks]);

  const handleJobUpdate = useCallback((updatedJob: PendingMusicJob) => {
    setActiveMusicJobs((prev) =>
      prev.map((job) => (job.id === updatedJob.id ? updatedJob : job)),
    );
  }, []);

  const handleJobsRefresh = useCallback(() => {
    fetchActiveJobs();
  }, [fetchActiveJobs]);

  const handleCancelJob = useCallback(async (jobId: string) => {
    try {
      await clearMusicJob(jobId);
      setActiveMusicJobs((prev) => prev.filter((j) => j.id !== jobId));
      v2Toast.success({ title: "Generation cancelled" });
    } catch (err) {
      console.error("Error cancelling job:", err);
      v2Toast.error({ title: "Failed to cancel generation" });
    }
  }, []);

  const handleViewTrack = useCallback(
    async (job: PendingMusicJob) => {
      // Clear the completed job from the queue.
      await clearMusicJob(job.id);
      setActiveMusicJobs((prev) => prev.filter((j) => j.id !== job.id));
      // Refresh the track list.
      fetchSavedTracks();
    },
    [fetchSavedTracks],
  );

  const handleDismissJob = useCallback(async (jobId: string) => {
    await clearMusicJob(jobId);
    setActiveMusicJobs((prev) => prev.filter((j) => j.id !== jobId));
  }, []);

  // Extract storage path from a public URL.
  const extractStoragePath = (url: string): string | null => {
    if (!url) return null;
    const marker = "/object/public/music-tracks/";
    const idx = url.indexOf(marker);
    if (idx === -1) return null;
    return decodeURIComponent(url.substring(idx + marker.length));
  };

  const handleDeleteTrack = async (trackId: string) => {
    try {
      // First get the track to find storage paths.
      const trackToDelete = savedTracks.find((t) => t.id === trackId);

      const { error } = await supabase
        .from("music_tracks")
        .delete()
        .eq("id", trackId);

      if (error) {
        console.error("Error deleting track:", error);
        v2Toast.error({ title: `Failed to delete track: ${error.message}` });
        return;
      }

      // Clean up storage files (best-effort, don't block on failure).
      if (trackToDelete) {
        try {
          const audioPath = extractStoragePath(trackToDelete.audioUrl);
          const imagePath = extractStoragePath(trackToDelete.imageUrl);
          const pathsToDelete = [audioPath, imagePath].filter(
            Boolean,
          ) as string[];
          if (pathsToDelete.length > 0) {
            await supabase.storage.from("music-tracks").remove(pathsToDelete);
          }
        } catch (storageErr) {
          console.warn("Storage cleanup failed (non-critical):", storageErr);
        }
      }

      setSavedTracks((prev) => prev.filter((t) => t.id !== trackId));
      v2Toast.success({ title: "Track deleted" });
    } catch (err) {
      console.error("Error deleting track:", err);
      v2Toast.error({ title: "Failed to delete track" });
    }
  };

  return (
    <div className="rounded-2xl bg-background">
      <div className="mx-auto max-w-6xl">
        <Tabs defaultValue="music" className="space-y-6">
          <TabsList>
            <TabsTrigger value="music" className="gap-2">
              <Music className="h-4 w-4" aria-hidden />
              Music
            </TabsTrigger>
            <TabsTrigger value="lyrics" className="gap-2">
              <FileText className="h-4 w-4" aria-hidden />
              Lyrics
            </TabsTrigger>
          </TabsList>

          <TabsContent value="music" className="space-y-6">
            {activeMusicJobs.length > 0 && (
              <V2MusicInProgress
                activeJobs={activeMusicJobs}
                onCancelJob={handleCancelJob}
                onViewTrack={handleViewTrack}
                onDismissJob={handleDismissJob}
                portalClass={portalClass}
              />
            )}

            <V2MusicGenerator
              onTracksGenerated={handleTracksGenerated}
              activeJobs={activeMusicJobs}
              onJobUpdate={handleJobUpdate}
              onJobsRefresh={handleJobsRefresh}
            />

            {isLoading ? (
              <div className="py-8 text-center text-muted-foreground">
                Loading your saved tracks...
              </div>
            ) : savedTracks.length > 0 ? (
              <V2GeneratedTracks
                tracks={savedTracks}
                onDeleteTrack={handleDeleteTrack}
                portalClass={portalClass}
              />
            ) : null}
          </TabsContent>

          <TabsContent value="lyrics">
            <V2LyricsGenerator />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
