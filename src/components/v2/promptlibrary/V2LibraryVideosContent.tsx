import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Play, Share2, Trash2, Video } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useV2Shell } from "@/components/v2/V2Layout";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2EmptyState, V2LoadingState } from "@/components/v2/states/V2States";
import VideoPlayer from "@/components/VideoPlayer";

/**
 * v2 port of the "Videos" tab of the v1 Library page. v1 source:
 * src/components/VideosContent.tsx (rendered inside src/pages/Library.tsx,
 * v1 route "/library").
 *
 * Data parity - same tables, queryKeys, mutations, invalidations:
 *  - videos: table "user_videos", queryKey ["userVideos", user.id], ordered
 *    created_at desc.
 *  - realtime INSERT subscription (channel user_videos_<id>) preserved.
 *  - deleteVideo, shareVideo mutations replicated verbatim.
 *
 * Delete behavior (matched EXACTLY to v1): v1 uses an AlertDialog confirm for
 * video delete, so the same AlertDialog is preserved (identical copy).
 *
 * Cross-links: v1 shareVideo copied `${origin}/shared-video/<slug>`. Retargeted
 * to the working v2 route `${origin}/v2/shared-video/<slug>` (verified in
 * App.tsx).
 *
 * Restyle only: glass-card + raw scrims (bg-black/60, text-white) -> shadcn Card
 * + tokenized scrim (bg-foreground/60, text-background); sonner toast ->
 * v2Toast. VideoPlayer is reused as-is (it renders no raw color chrome that
 * conflicts). Portaled Radix content re-themed via useV2Shell.
 */

interface UserVideo {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  video_url: string;
  thumbnail_url: string | null;
  prompt_used: string | null;
  model_used: string | null;
  duration_seconds: number | null;
  is_public: boolean;
  download_count: number;
  created_at: string;
  share_slug?: string | null;
}

export function V2LibraryVideosContent() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { isDark, scale } = useV2Shell();
  const portalClass = cn("v2-theme", isDark && "dark");
  const portalStyle = { zoom: scale };

  const [selectedVideo, setSelectedVideo] = useState<UserVideo | null>(null);
  const [videoToDelete, setVideoToDelete] = useState<UserVideo | null>(null);

  const { data: videos, isLoading } = useQuery({
    queryKey: ["userVideos", user?.id],
    queryFn: async () => {
      if (!user?.id) return [] as UserVideo[];

      const { data, error } = await supabase
        .from("user_videos")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return (data || []) as UserVideo[];
    },
    enabled: !!user?.id,
  });

  // Realtime: refresh gallery when new videos are inserted (any tab/device)
  useEffect(() => {
    if (!user?.id) return;
    const channel = supabase
      .channel(`user_videos_${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "user_videos",
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["userVideos", user.id] });
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, queryClient]);

  const deleteVideoMutation = useMutation({
    mutationFn: async (videoId: string) => {
      const { error } = await supabase
        .from("user_videos")
        .delete()
        .eq("id", videoId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["userVideos", user?.id] });
      setSelectedVideo(null);
      setVideoToDelete(null);
      v2Toast.success({ title: "Video deleted successfully" });
    },
    onError: (error) => {
      console.error("Failed to delete video:", error);
      v2Toast.error({ title: "Failed to delete video" });
    },
  });

  const shareVideoMutation = useMutation({
    mutationFn: async (video: UserVideo) => {
      const slug =
        video.share_slug ||
        `video-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      if (!video.share_slug) {
        const { error } = await supabase
          .from("user_videos")
          .update({ share_slug: slug })
          .eq("id", video.id);
        if (error) throw error;
      }
      return slug;
    },
    onSuccess: (slug) => {
      queryClient.invalidateQueries({ queryKey: ["userVideos", user?.id] });
      const url = `${window.location.origin}/v2/shared-video/${slug}`;
      navigator.clipboard.writeText(url);
      v2Toast.success({ title: "Share link copied to clipboard!" });
    },
    onError: () => v2Toast.error({ title: "Failed to generate share link" }),
  });

  const handleDeleteClick = (e: React.MouseEvent, video: UserVideo) => {
    e.stopPropagation();
    setVideoToDelete(video);
  };

  const confirmDelete = () => {
    if (videoToDelete) {
      deleteVideoMutation.mutate(videoToDelete.id);
    }
  };

  if (isLoading) {
    return <V2LoadingState message="Loading your videos..." />;
  }

  if (!videos || videos.length === 0) {
    return (
      <V2EmptyState
        icon={Video}
        title="No Videos Yet"
        description="Videos you generate in Creator will appear here"
      />
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {videos.map((video) => (
          <Card
            key={video.id}
            className="group cursor-pointer overflow-hidden transition-all hover:shadow-lg"
            onClick={() => setSelectedVideo(video)}
          >
            <div className="relative aspect-video bg-muted">
              {video.thumbnail_url ? (
                <img
                  src={video.thumbnail_url}
                  alt={video.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <video
                  src={video.video_url}
                  className="h-full w-full object-cover"
                  muted
                  preload="metadata"
                />
              )}
              <div className="absolute inset-0 flex items-center justify-center bg-foreground/0 opacity-0 transition-colors group-hover:bg-foreground/60 group-hover:opacity-100">
                <Play className="h-12 w-12 text-background" fill="currentColor" aria-hidden />
              </div>
            </div>
            <CardContent className="p-3">
              <p className="truncate text-sm font-medium">{video.title}</p>
              <div className="mt-2 flex items-center justify-between">
                <span className="text-xs text-muted-foreground">
                  {video.model_used || "Unknown model"}
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0"
                    onClick={(e) => {
                      e.stopPropagation();
                      shareVideoMutation.mutate(video);
                    }}
                    aria-label="Share video"
                  >
                    <Share2 className="h-4 w-4" aria-hidden />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    onClick={(e) => handleDeleteClick(e, video)}
                    aria-label="Delete video"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog
        open={!!selectedVideo}
        onOpenChange={(open) => !open && setSelectedVideo(null)}
      >
        <DialogContent
          className={cn(
            "max-h-[90vh] max-w-4xl overflow-y-auto",
            portalClass,
          )}
          style={portalStyle}
        >
          <DialogHeader>
            <DialogTitle>{selectedVideo?.title}</DialogTitle>
          </DialogHeader>
          {selectedVideo && (
            <div className="space-y-4">
              <VideoPlayer
                src={selectedVideo.video_url}
                filename={selectedVideo.title}
                className="w-full rounded-md"
              />
              <div className="grid grid-cols-2 gap-4 text-sm">
                {selectedVideo.model_used && (
                  <div>
                    <p className="text-muted-foreground">Model Used</p>
                    <p className="font-medium">{selectedVideo.model_used}</p>
                  </div>
                )}
                <div>
                  <p className="text-muted-foreground">Created</p>
                  <p className="font-medium">
                    {new Date(selectedVideo.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>
              {selectedVideo.prompt_used && (
                <div>
                  <p className="mb-1 text-muted-foreground">Prompt Used</p>
                  <p className="rounded-md bg-muted p-3 text-sm">
                    {selectedVideo.prompt_used}
                  </p>
                </div>
              )}
              {selectedVideo.description && (
                <div>
                  <p className="mb-1 text-muted-foreground">Description</p>
                  <p className="text-sm">{selectedVideo.description}</p>
                </div>
              )}
              <Button
                variant="destructive"
                className="w-full"
                onClick={() => setVideoToDelete(selectedVideo)}
              >
                <Trash2 className="mr-2 h-4 w-4" aria-hidden />
                Delete Video
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!videoToDelete}
        onOpenChange={(open) => !open && setVideoToDelete(null)}
      >
        <AlertDialogContent className={portalClass} style={portalStyle}>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Video</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{videoToDelete?.title}"? This
              action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteVideoMutation.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <Trash2 className="mr-2 h-4 w-4" aria-hidden />
              )}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
