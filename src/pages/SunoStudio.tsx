import { useState, useEffect, useCallback } from "react";
import { MusicGenerator } from "@/components/suno/MusicGenerator";
import { GeneratedTracks } from "@/components/suno/GeneratedTracks";
import { MusicInProgress } from "@/components/suno/MusicInProgress";
import { LyricsGenerator } from "@/components/suno/LyricsGenerator";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Music, FileText } from "lucide-react";
import { 
  getActiveMusicJobs, 
  clearMusicJob, 
  type PendingMusicJob 
} from "@/hooks/usePendingMusicJob";

export interface GeneratedTrack {
  id: string;
  audioUrl: string;
  imageUrl: string;
  title: string;
  prompt: string;
  tags: string;
  duration: number;
  createTime: string;
}

const SunoStudio = () => {
  const { user } = useAuth();
  const [savedTracks, setSavedTracks] = useState<GeneratedTrack[]>([]);
  const [activeMusicJobs, setActiveMusicJobs] = useState<PendingMusicJob[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Fetch saved tracks from database
  const fetchSavedTracks = useCallback(async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('music_tracks')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching saved tracks:', error);
        toast.error('Failed to load saved tracks');
      } else if (data) {
        const tracks: GeneratedTrack[] = data.map((track) => ({
          id: track.id,
          audioUrl: track.audio_url,
          imageUrl: track.image_url || '',
          title: track.title,
          prompt: track.prompt || '',
          tags: track.tags || '',
          duration: Number(track.duration) || 0,
          createTime: track.created_at,
        }));
        setSavedTracks(tracks);
      }
    } catch (err) {
      console.error('Error fetching saved tracks:', err);
    }
  }, [user]);

  // Fetch active jobs from database - using standalone function
  const fetchActiveJobs = useCallback(async () => {
    if (!user) return;

    try {
      const jobs = await getActiveMusicJobs(user.id);
      setActiveMusicJobs(jobs);
    } catch (err) {
      console.error('Error fetching active jobs:', err);
    }
  }, [user]);

  // Initial load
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
    // Refresh tracks from database after generation completes
    fetchSavedTracks();
  }, [fetchSavedTracks]);

  const handleJobUpdate = useCallback((updatedJob: PendingMusicJob) => {
    setActiveMusicJobs((prev) => 
      prev.map((job) => job.id === updatedJob.id ? updatedJob : job)
    );
  }, []);

  const handleJobsRefresh = useCallback(() => {
    fetchActiveJobs();
  }, [fetchActiveJobs]);

  const handleCancelJob = useCallback(async (jobId: string) => {
    try {
      await clearMusicJob(jobId);
      setActiveMusicJobs((prev) => prev.filter((j) => j.id !== jobId));
      toast.success('Generation cancelled');
    } catch (err) {
      console.error('Error cancelling job:', err);
      toast.error('Failed to cancel generation');
    }
  }, []);

  const handleViewTrack = useCallback(async (job: PendingMusicJob) => {
    // Clear the completed job from the queue
    await clearMusicJob(job.id);
    setActiveMusicJobs((prev) => prev.filter((j) => j.id !== job.id));
    // Refresh the track list
    fetchSavedTracks();
  }, [fetchSavedTracks]);

  const handleDismissJob = useCallback(async (jobId: string) => {
    await clearMusicJob(jobId);
    setActiveMusicJobs((prev) => prev.filter((j) => j.id !== jobId));
  }, []);

  const handleDeleteTrack = async (trackId: string) => {
    try {
      // First get the track to find storage paths
      const trackToDelete = savedTracks.find((t) => t.id === trackId);
      
      const { error } = await supabase
        .from('music_tracks')
        .delete()
        .eq('id', trackId);

      if (error) {
        console.error('Error deleting track:', error);
        toast.error(`Failed to delete track: ${error.message}`);
        return;
      }

      // Clean up storage files (best-effort, don't block on failure)
      if (trackToDelete) {
        try {
          const audioPath = extractStoragePath(trackToDelete.audioUrl);
          const imagePath = extractStoragePath(trackToDelete.imageUrl);
          const pathsToDelete = [audioPath, imagePath].filter(Boolean) as string[];
          if (pathsToDelete.length > 0) {
            await supabase.storage.from('music-tracks').remove(pathsToDelete);
          }
        } catch (storageErr) {
          console.warn('Storage cleanup failed (non-critical):', storageErr);
        }
      }

      setSavedTracks((prev) => prev.filter((t) => t.id !== trackId));
      toast.success('Track deleted');
    } catch (err) {
      console.error('Error deleting track:', err);
      toast.error('Failed to delete track');
    }
  };

  // Extract storage path from a public URL
  const extractStoragePath = (url: string): string | null => {
    if (!url) return null;
    const marker = '/object/public/music-tracks/';
    const idx = url.indexOf(marker);
    if (idx === -1) return null;
    return decodeURIComponent(url.substring(idx + marker.length));
  };

  return (
    <div className="min-h-screen rounded-2xl bg-background">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
            Revven Music Studio
          </h1>
          <p className="text-muted-foreground">
            Create AI-generated music and lyrics with powerful AI models
          </p>
        </div>

        <Tabs defaultValue="music" className="space-y-6">
          <TabsList>
            <TabsTrigger value="music" className="gap-2">
              <Music className="h-4 w-4" />
              Music
            </TabsTrigger>
            <TabsTrigger value="lyrics" className="gap-2">
              <FileText className="h-4 w-4" />
              Lyrics
            </TabsTrigger>
          </TabsList>

          <TabsContent value="music" className="space-y-6">
            {activeMusicJobs.length > 0 && (
              <MusicInProgress
                activeJobs={activeMusicJobs}
                onCancelJob={handleCancelJob}
                onViewTrack={handleViewTrack}
                onDismissJob={handleDismissJob}
              />
            )}

            <MusicGenerator 
              onTracksGenerated={handleTracksGenerated}
              activeJobs={activeMusicJobs}
              onJobUpdate={handleJobUpdate}
              onJobsRefresh={handleJobsRefresh}
            />

            {isLoading ? (
              <div className="text-center text-muted-foreground py-8">
                Loading your saved tracks...
              </div>
            ) : savedTracks.length > 0 ? (
              <GeneratedTracks tracks={savedTracks} onDeleteTrack={handleDeleteTrack} />
            ) : null}
          </TabsContent>

          <TabsContent value="lyrics">
            <LyricsGenerator />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default SunoStudio;
